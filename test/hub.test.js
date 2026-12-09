import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { LifedomusClient } from '../src/client.js';
import { normalizeConfig } from '../src/config.js';
import { buildCommand, featureNameOf } from '../src/devices.js';
import { Hub, TRIGGER_CONNECTION, TRIGGER_DETECTOR } from '../src/hub.js';
import { CONFIG, KEYS, createFakeBox } from './fakeBox.js';

function setup(box = createFakeBox()) {
  const gladys = createFakeGladys();
  const hub = new Hub(gladys, {
    createClient: (config) => new LifedomusClient(config, { transport: box.transport }),
  });
  hub.configure(normalizeConfig(CONFIG));
  return { gladys, hub, box };
}

const idOf = (gladys, kind, key) => gladys.externalIds(kind, key).device;

test('Gladys accepts the discovery payload, and unsupported models are left out', async () => {
  const { gladys, hub } = setup();
  const devices = await hub.discover();
  await gladys.publishDiscoveredDevices(devices);
  // light, dimmer, cover, temperature sensor, motion detector (the CS27 sensor is unknown).
  assert.equal(gladys.fake.discoveredDevices.length, 5);
  assert.ok(!devices.some((d) => d.name === 'Inconnu'));
});

test('every feature carries the columns Gladys needs to create it', async () => {
  const { hub } = setup();
  for (const device of await hub.discover()) {
    for (const feature of device.features) {
      for (const column of ['name', 'min', 'max', 'read_only', 'has_feedback']) {
        assert.notEqual(feature[column], undefined, `${feature.external_id}.${column}`);
      }
      assert.ok(feature.min <= feature.max, `${feature.external_id}: min <= max`);
    }
  }
});

test('external ids come from the device key, never from the label', async () => {
  const { gladys, hub } = setup();
  const ids = (await hub.discover()).map((d) => d.external_id);
  assert.ok(ids.includes(idOf(gladys, 'light', KEYS.light)));
  assert.ok(ids.includes(idOf(gladys, 'light', KEYS.dimmer)), 'a dimmer is a light');
  assert.ok(ids.includes(idOf(gladys, 'cover', KEYS.cover)));
});

test('refresh publishes the states: on/off, brightness, inverted shutter position, decimals', async () => {
  const { gladys, hub } = setup();
  await hub.discover();
  assert.equal(await hub.refresh(), 5);
  const states = Object.fromEntries(
    gladys.fake.states.map((s) => [s.device_feature_external_id, s.state]),
  );
  const feature = (kind, key, name) => gladys.externalIds(kind, key).feature(name);
  assert.equal(states[feature('light', KEYS.light, 'on-off')], 1);
  assert.equal(states[feature('light', KEYS.dimmer, 'brightness')], 40);
  assert.equal(
    states[feature('cover', KEYS.cover, 'cover-position')],
    70,
    'the box counts 30 closed',
  );
  assert.equal(states[feature('sensor', KEYS.temperature, 'value')], 21.5, 'comma decimal');
  assert.equal(states[feature('detector', KEYS.motion, 'triggered')], 0);
  assert.equal(hub.connected, true);
  assert.equal(hub.version, '5.2.1');
});

test('a detector fires one event per 0 -> 1 transition, none on the first read nor the clear', async () => {
  const { gladys, hub, box } = setup();
  await hub.refresh();
  assert.equal(gladys.fake.sceneEvents.length, 0, 'first read: no known previous state');
  box.motion = 'true';
  await hub.refresh();
  await hub.refresh();
  assert.equal(gladys.fake.sceneEvents.length, 1, 'one event while it stays triggered');
  const [event] = gladys.fake.sceneEvents;
  assert.equal(event.key, TRIGGER_DETECTOR);
  assert.deepEqual(event.data, {
    device: idOf(gladys, 'detector', KEYS.motion),
    device_name: 'Mouvement',
    room: 'Salon',
  });
  box.motion = 'false';
  await hub.refresh();
  assert.equal(gladys.fake.sceneEvents.length, 1, 'the clear fires nothing');
});

test('losing and recovering the box fires connection_changed', async () => {
  const { gladys, hub, box } = setup();
  await hub.refresh();
  box.down = true;
  assert.equal(await hub.refresh(), 0);
  assert.equal(hub.connected, false);
  assert.match(hub.lastError, /ECONNREFUSED/);
  box.down = false;
  await hub.refresh();
  assert.deepEqual(
    gladys.fake.sceneEvents.map((e) => [e.key, e.data.status]),
    [
      [TRIGGER_CONNECTION, 'lost'],
      [TRIGGER_CONNECTION, 'connected'],
    ],
  );
});

test('an unconfigured hub reads nothing', async () => {
  const gladys = createFakeGladys();
  const hub = new Hub(gladys);
  hub.configure(normalizeConfig());
  assert.equal(hub.configured, false);
  assert.equal(await hub.refresh(), 0);
  await assert.rejects(hub.discover(), /not configured/);
});

test('commands: on/off, brightness, shutter movement and position', async () => {
  const { gladys, hub } = setup();
  await hub.discover();
  const light = hub.snapshotOf(idOf(gladys, 'light', KEYS.light));
  const dimmer = hub.snapshotOf(idOf(gladys, 'light', KEYS.dimmer));
  const cover = hub.snapshotOf(idOf(gladys, 'cover', KEYS.cover));
  assert.deepEqual(buildCommand(light, 'on-off', 1), {
    deviceKey: KEYS.light,
    propClsid: 'CLSID-DEVC-PROP-TOR-SW',
    actionClsid: 'CLSID-ACTION-ON',
  });
  assert.equal(buildCommand(dimmer, 'on-off', 0).propClsid, 'CLSID-DEVC-PROP-DIMMER-SW');
  assert.deepEqual(buildCommand(dimmer, 'brightness', 150).args, { percentage: 100 });
  assert.equal(buildCommand(cover, 'cover-state', 1).actionClsid, 'CLSID-ACTION-UP');
  assert.equal(buildCommand(cover, 'cover-state', 0).actionClsid, 'CLSID-ACTION-DOWN');
  assert.equal(buildCommand(cover, 'cover-state', -1).actionClsid, 'CLSID-ACTION-STOP');
  assert.deepEqual(buildCommand(cover, 'cover-position', 80).args, { position: 20 });
  assert.equal(buildCommand(light, 'unknown', 1), undefined);
  const feature = gladys.externalIds('light', KEYS.dimmer).feature('brightness');
  assert.equal(featureNameOf(gladys, dimmer, feature), 'brightness');
});

test('hub.execute sends the command to the box', async () => {
  const { gladys, hub, box } = setup();
  await hub.discover();
  await hub.execute(buildCommand(hub.snapshotOf(idOf(gladys, 'light', KEYS.light)), 'on-off', 0));
  const { body } = box.calls.at(-1);
  assert.match(body, /CLSID-ACTION-OFF/);
  assert.match(body, /CLSID-DEVC-PROP-TOR-SW/);
});
