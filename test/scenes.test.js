import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { LifedomusClient } from '../src/client.js';
import { normalizeConfig } from '../src/config.js';
import { Hub } from '../src/hub.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { CONFIG, KEYS, createFakeBox } from './fakeBox.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const declared = (key) => manifest.scene_actions.find((a) => a.key === key);

async function setup() {
  const box = createFakeBox();
  const gladys = createFakeGladys();
  const hub = new Hub(gladys, {
    createClient: (config) => new LifedomusClient(config, { transport: box.transport }),
  });
  hub.configure(normalizeConfig(CONFIG));
  await hub.discover();
  return { box, gladys, hub };
}

function assertDeclaredOutputs(key, outputs) {
  const keys = declared(key).outputs.map((o) => o.key);
  for (const output of Object.keys(outputs)) {
    assert.ok(keys.includes(output), `output "${output}" of ${key} is not declared`);
  }
}

test('refresh_devices reads the box and returns the declared outputs', async () => {
  const { hub } = await setup();
  const outputs = await SCENE_ACTIONS.refresh_devices(hub);
  assert.deepEqual(outputs, { devices: 5, connected: true });
  assertDeclaredOutputs('refresh_devices', outputs);
});

test('set_light turns the chosen light on or off', async () => {
  const { box, gladys, hub } = await setup();
  const device = gladys.externalIds('light', KEYS.light).device;
  const outputs = await SCENE_ACTIONS.set_light(hub, { fields: { device, state: 'off' } });
  assert.deepEqual(outputs, { done: true });
  assertDeclaredOutputs('set_light', outputs);
  assert.match(box.calls.at(-1).body, /CLSID-ACTION-OFF/);
});

test('set_light reports a device that is not a light through its output', async () => {
  const { gladys, hub } = await setup();
  const device = gladys.externalIds('cover', KEYS.cover).device;
  assert.deepEqual(await SCENE_ACTIONS.set_light(hub, { fields: { device, state: 'on' } }), {
    done: false,
  });
});

test('move_cover opens, closes and stops a shutter', async () => {
  const { box, gladys, hub } = await setup();
  const device = gladys.externalIds('cover', KEYS.cover).device;
  for (const [movement, action] of [
    ['open', 'CLSID-ACTION-UP'],
    ['close', 'CLSID-ACTION-DOWN'],
    ['stop', 'CLSID-ACTION-STOP'],
  ]) {
    const outputs = await SCENE_ACTIONS.move_cover(hub, { fields: { device, movement } });
    assert.deepEqual(outputs, { done: true });
    assert.match(box.calls.at(-1).body, new RegExp(action));
  }
  assert.deepEqual(await SCENE_ACTIONS.move_cover(hub, { fields: { device, movement: 'bogus' } }), {
    done: false,
  });
});

test('the scene event data only carries keys the trigger declares', async () => {
  const { box, gladys, hub } = await setup();
  await hub.refresh();
  box.motion = 'true';
  await hub.refresh();
  const [{ key, data }] = gladys.fake.sceneEvents;
  const trigger = manifest.scene_triggers.find((t) => t.key === key);
  const allowed = [...trigger.fields, ...trigger.variables].map((f) => f.key);
  for (const [name, value] of Object.entries(data)) {
    assert.ok(allowed.includes(name), `data.${name} would be dropped by the core`);
    assert.notEqual(typeof value, 'object');
  }
});
