// A fake Lifedomus box: a transport for LifedomusClient that answers like the
// real one (SOAP/XML), without any network.

export const KEYS = {
  site: `SITE_${'1'.repeat(35)}`,
  user: `USER_${'2'.repeat(35)}`,
  session: 'a'.repeat(40),
  light: `DEVC_${'3'.repeat(35)}`,
  dimmer: `DEVC_${'4'.repeat(35)}`,
  cover: `DEVC_${'5'.repeat(35)}`,
  temperature: `DEVC_${'6'.repeat(35)}`,
  motion: `DEVC_${'7'.repeat(35)}`,
  unknownSensor: `DEVC_${'8'.repeat(35)}`,
};

const state = (clsid, value, unit = '', type = 'BOOLEAN') =>
  `<state><state_clsid>${clsid}</state_clsid><type>${type}</type><values><value><value>${value}</value><unit>${unit}</unit></value></values></state>`;

const device = (key, clsid, label, { props = [], states = [] } = {}) =>
  `<device><device_key>${key}</device_key><device_clsid>${clsid}</device_clsid><label>${label}</label><room_label>Salon</room_label>` +
  `<actions>${props.map((p) => `<action><prop_clsid>${p}</prop_clsid></action>`).join('')}</actions>` +
  `<states>${states.join('')}</states></device>`;

const envelope = (...returns) =>
  `<?xml version="1.0"?><soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body>${returns
    .map((r) => `<return>${r}</return>`)
    .join('')}</soap:Body></soap:Envelope>`;

/**
 * @param {object} [options]
 * @param {string} [options.password] password the box accepts
 */
export function createFakeBox({ password = 'secret' } = {}) {
  const box = {
    calls: [],
    motion: 'false',
    lightOn: 'true',
    down: false,
    // Per-category answers, editable by the tests.
    categories: {},
    async transport(method, path, body = '') {
      const call = { method, path, body };
      box.calls.push(call);
      if (box.down) {
        throw new Error('connect ECONNREFUSED');
      }
      const name = path.replace('DomoBox/', '');
      if (name === 'CoreServices/GetVersion') return { status: 200, text: envelope('5.2.1') };
      if (name === 'Account/GetUUID') return { status: 200, text: envelope('uuid-1') };
      if (name === 'Site/GetNameList') {
        return {
          status: 200,
          text: envelope(`<site_key>${KEYS.site}</site_key><label>Maison</label>`),
        };
      }
      if (name === 'User/GetNameList') {
        return {
          status: 200,
          text: envelope(`<user_key>${KEYS.user}</user_key><nickname>Alice</nickname>`),
        };
      }
      if (name === 'User/Login') {
        const ok = body.includes(`<password>${password}</password>`);
        return { status: 200, text: envelope(ok ? KEYS.session : '') };
      }
      if (
        !body.includes(`<session_key>${KEYS.session}</session_key>`) &&
        name !== 'CoreServices/GetVersion'
      ) {
        return { status: 403, text: '' };
      }
      if (name === 'Mobile/GetDevicesFromCatg') {
        const category = body.match(/<category_clsid>([^<]+)</)[1];
        return { status: 200, text: envelope(...(box.devicesOf(category) ?? [])) };
      }
      if (name === 'CoreServices/ExecuteOneAction') return { status: 200, text: envelope('') };
      return { status: 404, text: '' };
    },
    devicesOf(category) {
      if (category === 'CLSID-DEVC-A-EC') {
        return [
          device(KEYS.light, 'CLSID-DEVC-A-EC01', 'Lampe', {
            props: ['CLSID-DEVC-PROP-TOR-SW'],
            states: [state('CLSID-STATE-LIGHT', box.lightOn)],
          }),
          device(KEYS.dimmer, 'CLSID-DEVC-A-EC03', 'Variateur', {
            props: ['CLSID-DEVC-PROP-DIMMER-SW', 'CLSID-DEVC-PROP-DIMMER-VA-POS'],
            states: [
              state('CLSID-STATE-LIGHT', 'true'),
              state('CLSID-STATE-POSITION-PERCENTAGE', '40', '%', 'NUMERIC'),
            ],
          }),
        ];
      }
      if (category === 'CLSID-DEVC-A-MO') {
        return [
          device(KEYS.cover, 'CLSID-DEVC-A-MO09', 'Volet', {
            props: ['CLSID-DEVC-PROP-MOTOR-UD'],
            states: [state('CLSID-STATE-POSITION-PERCENTAGE', '30', '%', 'NUMERIC')],
          }),
        ];
      }
      if (category === 'CLSID-DEVC-M-CS') {
        return [
          device(KEYS.temperature, 'CLSID-DEVC-M-CS15', 'Température', {
            states: [state('CLSID-STATE-VALUE', '21,5', '°C', 'NUMERIC')],
          }),
          device(KEYS.unknownSensor, 'CLSID-DEVC-M-CS27', 'Inconnu', {
            states: [state('CLSID-STATE-VALUE', '1', '', 'NUMERIC')],
          }),
        ];
      }
      if (category === 'CLSID-DEVC-S-DT') {
        return [
          device(KEYS.motion, 'CLSID-DEVC-S-DT09', 'Mouvement', {
            states: [state('CLSID-STATE-TRIGGERRED', box.motion)],
          }),
        ];
      }
      return [];
    },
  };
  return box;
}

export const CONFIG = {
  host: '192.168.1.50',
  site_key: KEYS.site,
  user_key: KEYS.user,
  password: 'secret',
};
