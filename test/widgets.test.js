import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { LifedomusClient } from '../src/client.js';
import { normalizeConfig } from '../src/config.js';
import { Hub } from '../src/hub.js';
import { GATEWAY_STATUS_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { CONFIG, createFakeBox } from './fakeBox.js';

const widget = WIDGETS[GATEWAY_STATUS_WIDGET];

function setup(config = CONFIG) {
  const box = createFakeBox();
  const gladys = createFakeGladys();
  const hub = new Hub(gladys, {
    createClient: (c) => new LifedomusClient(c, { transport: box.transport }),
  });
  hub.configure(normalizeConfig(config));
  return { box, gladys, hub };
}

const statusColors = (content) =>
  content.components.find((c) => c.type === 'status').items.map((item) => item.color);

test('the content is rendered exactly as sent, in every state', async () => {
  const { box, hub } = setup();
  assert.deepEqual(validateWidgetContent(await widget.get(hub)), [], 'connecting');
  await hub.discover();
  await hub.refresh();
  const content = await widget.get(hub);
  assert.deepEqual(validateWidgetContent(content), [], 'connected');
  assert.equal(statusColors(content)[0], 'success');
  box.down = true;
  await hub.refresh();
  const lost = await widget.get(hub);
  assert.deepEqual(validateWidgetContent(lost), [], 'unreachable');
  assert.equal(statusColors(lost)[0], 'danger');
  const { hub: bare } = setup({});
  const notConfigured = await widget.get(bare);
  assert.deepEqual(validateWidgetContent(notConfigured), [], 'not configured');
  assert.equal(statusColors(notConfigured)[0], 'warning');
});

test('the widget counts the devices by family', async () => {
  const { hub } = setup();
  await hub.discover();
  const items = (await widget.get(hub)).components[0].items;
  assert.deepEqual(
    items.slice(1).map((i) => i.value),
    ['2', '1', '2'],
  );
});

test('the refresh button re-reads the box and answers with a toast', async () => {
  const { hub } = setup();
  const toast = await widget.action(hub, { actionKey: 'refresh', params: {} });
  assert.match(toast.en, /5 devices/);
  await assert.rejects(
    widget.action(hub, { actionKey: 'bogus', params: {} }),
    /Unknown widget action/,
  );
});

test('refreshWidgets nudges every declared widget', () => {
  const gladys = createFakeGladys();
  const nudged = [];
  gladys.requestWidgetRefresh = (key) => nudged.push(key);
  refreshWidgets(gladys);
  assert.deepEqual(nudged, [GATEWAY_STATUS_WIDGET]);
});
