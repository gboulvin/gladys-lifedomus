// -----------------------------------------------------------------------------
// Client of the local API of the Lifedomus box (Delta Dore).
//
// The box speaks SOAP over HTTPS on port 8443, with a self-signed certificate.
// The certificate is pinned by its SHA-256 fingerprint (given in the config, or
// learned on the first connection) instead of being validated by an authority.
//
// The HTTP layer is injectable (`options.transport`) so the tests never touch
// the network.
// -----------------------------------------------------------------------------

import https from 'node:https';
import { descendants, escapeXml, findAll, parseXml, text } from './xml.js';

export const LD_PORT = 8443;
const REQUEST_TIMEOUT_MS = 10_000;
const SOAP_NAMESPACE = 'http://schemas.xmlsoap.org/soap/envelope/';
const SESSION_KEY = /^[a-z0-9]{40}$/;
// Statuses the box answers when a session key is no longer accepted.
const SESSION_RETRY_STATUSES = new Set([401, 403, 500]);
// Requests sent without session key (the others carry the current one).
const NO_SESSION_ACTIONS = new Set(['Login', 'GetNameList']);
const PLAIN_GET = new Set(['Account/GetUUID', 'CoreServices/GetVersion']);

export class LifedomusError extends Error {}
export class LifedomusAuthError extends LifedomusError {}
export class LifedomusIdentityError extends LifedomusError {}

/** Lower-case hexadecimal fingerprint without separators. */
export function normalizeFingerprint(value) {
  return String(value ?? '')
    .replace(/[^0-9a-f]/gi, '')
    .toLowerCase();
}

/** Escape a value and refuse a tag name that is not a plain identifier. */
function tagName(name) {
  if (!/^[A-Za-z_][\w.-]*$/.test(name)) {
    throw new LifedomusError(`Invalid parameter name: ${name}`);
  }
  return name;
}

/** Build the SOAP envelope of a call. */
export function buildEnvelope(namespace, action, params) {
  const domain =
    namespace === 'CoreServices' || namespace === 'State' ? 'domobox' : 'domoboxbusiness';
  const body = Object.entries(params)
    .map(([key, value]) => `<${tagName(key)}>${escapeXml(value)}</${tagName(key)}>`)
    .join('');
  return (
    `<soap:Envelope xmlns:soap="${SOAP_NAMESPACE}"><soap:Body>` +
    `<ns2:${tagName(action)} xmlns:ns2="http://${tagName(namespace)}.ws.${domain}.com/">${body}</ns2:${action}>` +
    '</soap:Body></soap:Envelope>'
  );
}

/** XML descriptor of the arguments of an ExecuteOneAction call. */
export function buildActionDescriptor(args) {
  const items = Object.entries(args)
    .map(
      ([name, value]) =>
        `<arg><name>${escapeXml(name)}</name><value>${escapeXml(value)}</value></arg>`,
    )
    .join('');
  return `<args>${items}</args>`;
}

/**
 * Default transport: HTTPS to the box with the pinned certificate.
 * @param {{ host: string, getFingerprint: () => string, learnFingerprint: (fp: string) => void }} target
 */
export function createHttpsTransport({ host, getFingerprint, learnFingerprint }) {
  return (method, path, body) =>
    new Promise((resolve, reject) => {
      const request = https.request(
        {
          host,
          port: LD_PORT,
          path: `/${path}`,
          method,
          // Self-signed certificate: the identity is checked by the pinning below.
          rejectUnauthorized: false,
          headers: {
            Accept: '*/*',
            'Content-Type': 'text/xml; charset=utf-8',
            ...(body ? { 'Content-Length': Buffer.byteLength(body) } : {}),
          },
          // One connection per request, so the pinning runs every time.
          agent: false,
          timeout: REQUEST_TIMEOUT_MS,
        },
        (response) => {
          const chunks = [];
          response.on('data', (chunk) => chunks.push(chunk));
          response.on('end', () =>
            resolve({ status: response.statusCode, text: Buffer.concat(chunks).toString('utf8') }),
          );
        },
      );
      request.on('socket', (socket) => {
        const verify = () => {
          const seen = normalizeFingerprint(socket.getPeerCertificate()?.fingerprint256);
          const pinned = getFingerprint();
          if (!seen || (pinned && seen !== pinned)) {
            request.destroy(new LifedomusIdentityError('The certificate of the box changed'));
            return;
          }
          learnFingerprint(seen);
          // Nothing (password included) is sent before the box is identified.
          request.end(body);
        };
        socket.once('secureConnect', verify);
      });
      request.on('timeout', () =>
        request.destroy(new LifedomusError('The box did not answer in time')),
      );
      request.on('error', (err) =>
        reject(
          err instanceof LifedomusError
            ? err
            : new LifedomusError(`Connection failed: ${err.message}`),
        ),
      );
    });
}

export class LifedomusClient {
  /**
   * @param {{ host: string, site_key?: string, user_key?: string, password?: string,
   *   certificate_fingerprint?: string }} config
   * @param {{ transport?: (method: string, path: string, body?: string) => Promise<{status: number, text: string}> }} [options]
   */
  constructor(config, options = {}) {
    this.host = String(config.host ?? '')
      .trim()
      .replace(/^https?:\/\//, '')
      .replace(/\/+$/, '');
    this.siteKey = config.site_key ?? '';
    this.userKey = config.user_key ?? '';
    this.password = config.password ?? '';
    // Pinned by the user, or learned on the first connection of the process.
    this.fingerprint = normalizeFingerprint(config.certificate_fingerprint);
    this.sessionKey = null;
    this.transport =
      options.transport ??
      createHttpsTransport({
        host: this.host,
        getFingerprint: () => this.fingerprint,
        learnFingerprint: (fp) => {
          this.fingerprint = fp;
        },
      });
  }

  async #send(namespace, action, params) {
    const name = `${namespace}/${action}`;
    const plain = PLAIN_GET.has(name);
    const payload = { ...params };
    if (!plain && !NO_SESSION_ACTIONS.has(action) && this.sessionKey && !payload.session_key) {
      payload.session_key = this.sessionKey;
    }
    const response = await this.transport(
      plain ? 'GET' : 'POST',
      `DomoBox/${name}`,
      plain ? undefined : buildEnvelope(namespace, action, payload),
    );
    return response;
  }

  /**
   * Call the box and return the `<return>` elements of the SOAP body (the raw
   * text for the two plain GET requests). One re-login is attempted when the
   * session key is refused.
   */
  async request(namespace, action, params = {}) {
    let response = await this.#send(namespace, action, params);
    if (SESSION_RETRY_STATUSES.has(response.status) && this.sessionKey && action !== 'Login') {
      await this.login();
      response = await this.#send(namespace, action, params);
    }
    if (response.status !== 200) {
      throw new LifedomusError(`HTTP ${response.status} from ${namespace}/${action}`);
    }
    let root;
    try {
      root = parseXml(response.text);
    } catch (err) {
      throw new LifedomusError(`Invalid answer from ${namespace}/${action}: ${err.message}`);
    }
    return descendants(root, 'return');
  }

  /** Open a session. The box answers a refused login with an empty result. */
  async login() {
    if (!this.siteKey || !this.userKey || !this.password) {
      throw new LifedomusAuthError('Site, user and password are required');
    }
    this.sessionKey = null;
    const [result] = await this.request('User', 'Login', {
      site_key: this.siteKey,
      user_key: this.userKey,
      password: this.password,
    });
    const key = result?.text.trim() ?? '';
    if (!SESSION_KEY.test(key)) {
      throw new LifedomusAuthError('Login refused by the box');
    }
    this.sessionKey = key;
  }

  async getVersion() {
    const [result] = await this.request('CoreServices', 'GetVersion');
    return result?.text.trim() ?? '';
  }

  async getUuid() {
    const [result] = await this.request('Account', 'GetUUID');
    return result?.text.trim() ?? '';
  }

  /** Sites of the box: `[{ key, label }]`. */
  async listSites() {
    const returns = await this.request('Site', 'GetNameList');
    return returns
      .map((ret) => ({ key: text(ret, 'site_key'), label: text(ret, 'label') }))
      .filter((site) => site.key);
  }

  /** Users of a site: `[{ key, nickname }]`. */
  async listUsers(siteKey) {
    const returns = await this.request('User', 'GetNameList', { site_key: siteKey });
    return returns
      .map((ret) => ({ key: text(ret, 'user_key'), nickname: text(ret, 'nickname') }))
      .filter((user) => user.key && user.nickname);
  }

  /** Devices of a category (`CLSID-DEVC-A-EC`...), as raw `<device>` nodes. */
  async getDevices(categoryClsid) {
    if (!this.sessionKey) {
      await this.login();
    }
    const returns = await this.request('Mobile', 'GetDevicesFromCatg', {
      category_clsid: categoryClsid,
    });
    return returns.flatMap((ret) => {
      const devices = findAll(ret, 'device');
      return devices.length > 0 ? devices : [ret];
    });
  }

  /** Run an action on a device (`CoreServices/ExecuteOneAction`). */
  async executeAction({ deviceKey, propClsid, actionClsid, args }) {
    if (!/^DEVC_[0-9]{35}$/.test(deviceKey)) {
      throw new LifedomusError('Invalid device key');
    }
    if (!this.sessionKey) {
      await this.login();
    }
    await this.request('CoreServices', 'ExecuteOneAction', {
      site_key: this.siteKey,
      user_key: this.userKey,
      target_key: deviceKey,
      prop_clsid: propClsid,
      prop_numr: 0,
      action_clsid: actionClsid,
      ...(args ? { descriptor: buildActionDescriptor(args) } : {}),
    });
  }
}
