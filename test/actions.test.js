import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { ACTIONS } from '../src/actions.js';
import { LifedomusClient } from '../src/client.js';
import { normalizeConfig } from '../src/config.js';
import { Hub } from '../src/hub.js';
import { CONFIG, KEYS, createFakeBox } from './fakeBox.js';

// The actions ask the hub for their client: route it through the fake box.
function hubWith(config, box = createFakeBox()) {
  const hub = new Hub(createFakeGladys(), {
    createClient: (c) => new LifedomusClient(c, { transport: box.transport }),
  });
  hub.configure(normalizeConfig(config));
  return { hub, box };
}

test('actions without configuration ask to fill it in, in every language', async () => {
  const { hub } = hubWith({});
  for (const key of ['test_connection', 'list_accounts']) {
    const message = await ACTIONS[key](hub);
    for (const lang of ['en', 'fr', 'de', 'es']) {
      assert.ok(message[lang], `${key} message in ${lang}`);
    }
  }
});

test('test_connection reports the version and the number of devices', async () => {
  const { hub } = hubWith(CONFIG);
  const message = await ACTIONS.test_connection(hub);
  assert.match(message.en, /Connected \(box 5\.2\.1\): 5 devices found/);
  assert.match(message.fr, /Connecté/);
  assert.match(message.de, /Verbunden/);
  assert.match(message.es, /Conectado/);
});

test('test_connection reports a refused password', async () => {
  const { hub } = hubWith({ ...CONFIG, password: 'wrong' });
  const message = await ACTIONS.test_connection(hub);
  assert.match(message.en, /^Connection failed: Login refused/);
  assert.match(message.fr, /^Échec de la connexion/);
});

test('list_accounts shows the site and user keys to copy', async () => {
  const { hub } = hubWith({ host: CONFIG.host });
  const message = await ACTIONS.list_accounts(hub);
  assert.ok(message.en.includes(KEYS.site));
  assert.ok(message.en.includes(`Alice: ${KEYS.user}`));
});

test('an unreachable box gives a readable message', async () => {
  const box = createFakeBox();
  box.down = true;
  const { hub } = hubWith(CONFIG, box);
  assert.match((await ACTIONS.list_accounts(hub)).en, /^Connection failed: connect ECONNREFUSED/);
});

test('the config of the actions comes normalized', () => {
  const { hub } = hubWith(CONFIG);
  assert.equal(hub.config.site_key, KEYS.site);
  assert.equal(hub.config.poll_frequency, 60);
});
