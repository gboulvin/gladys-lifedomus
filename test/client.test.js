import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LifedomusAuthError,
  LifedomusClient,
  buildActionDescriptor,
  buildEnvelope,
  normalizeFingerprint,
} from '../src/client.js';
import { CONFIG, KEYS, createFakeBox } from './fakeBox.js';

const clientOf = (box, config = CONFIG) =>
  new LifedomusClient(config, { transport: box.transport });

test('login stores the session key and the following calls carry it', async () => {
  const box = createFakeBox();
  const client = clientOf(box);
  await client.login();
  const devices = await client.getDevices('CLSID-DEVC-A-EC');
  assert.equal(devices.length, 2);
  const last = box.calls.at(-1);
  assert.equal(last.method, 'POST');
  assert.equal(last.path, 'DomoBox/Mobile/GetDevicesFromCatg');
  assert.match(last.body, new RegExp(`<session_key>${KEYS.session}</session_key>`));
  assert.match(last.body, /xmlns:ns2="http:\/\/Mobile\.ws\.domoboxbusiness\.com\/"/);
});

test('a refused login (empty answer) is an authentication error', async () => {
  const client = clientOf(createFakeBox(), { ...CONFIG, password: 'wrong' });
  await assert.rejects(client.login(), LifedomusAuthError);
});

test('login needs the site, the user and the password', async () => {
  const client = clientOf(createFakeBox(), { host: 'box' });
  await assert.rejects(client.login(), LifedomusAuthError);
});

test('an expired session is renewed once, transparently', async () => {
  const box = createFakeBox();
  const client = clientOf(box);
  await client.login();
  client.sessionKey = 'b'.repeat(40); // the box refuses it with a 403
  const devices = await client.getDevices('CLSID-DEVC-S-DT');
  assert.equal(devices.length, 1);
  assert.equal(box.calls.filter((c) => c.path.endsWith('User/Login')).length, 2);
});

test('version, sites and users are plain reads that need no login', async () => {
  const box = createFakeBox();
  const client = clientOf(box, { host: 'https://192.168.1.50/' });
  assert.equal(client.host, '192.168.1.50');
  assert.equal(await client.getVersion(), '5.2.1');
  assert.equal(box.calls[0].method, 'GET');
  assert.deepEqual(await client.listSites(), [{ key: KEYS.site, label: 'Maison' }]);
  assert.deepEqual(await client.listUsers(KEYS.site), [{ key: KEYS.user, nickname: 'Alice' }]);
});

test('executeAction sends the descriptor and refuses a malformed device key', async () => {
  const box = createFakeBox();
  const client = clientOf(box);
  await client.executeAction({
    deviceKey: KEYS.dimmer,
    propClsid: 'CLSID-DEVC-PROP-DIMMER-VA-POS',
    actionClsid: 'CLSID-ACTION-VALUE',
    args: { percentage: 50 },
  });
  const { body } = box.calls.at(-1);
  assert.match(body, /<target_key>DEVC_4{35}<\/target_key>/);
  assert.match(body, /&lt;args&gt;&lt;arg&gt;&lt;name&gt;percentage&lt;\/name&gt;&lt;value&gt;50/);
  await assert.rejects(
    client.executeAction({ deviceKey: 'nope', propClsid: 'p', actionClsid: 'a' }),
    /Invalid device key/,
  );
});

test('a non-200 answer is an error', async () => {
  const client = new LifedomusClient(CONFIG, {
    transport: async () => ({ status: 404, text: '' }),
  });
  await assert.rejects(client.getVersion(), /HTTP 404/);
});

test('the envelope escapes values and refuses odd tag names', () => {
  assert.match(
    buildEnvelope('User', 'Login', { password: 'a<b&' }),
    /<password>a&lt;b&amp;<\/password>/,
  );
  assert.throws(() => buildEnvelope('User', 'Login', { 'a><b': 'x' }), /Invalid parameter name/);
  assert.equal(
    buildActionDescriptor({ position: 70 }),
    '<args><arg><name>position</name><value>70</value></arg></args>',
  );
});

test('fingerprints compare without separators nor case', () => {
  assert.equal(normalizeFingerprint('AB:cd:01'), 'abcd01');
  assert.equal(normalizeFingerprint(undefined), '');
});
