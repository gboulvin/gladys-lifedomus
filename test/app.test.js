import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { registerHandlers } from '../src/app.js';

test('an error of Gladys after the connection does not escape the connected listener', async () => {
  const gladys = createFakeGladys();
  registerHandlers(gladys);
  const read = gladys.getConfig.bind(gladys);
  let reads = 0;
  gladys.getConfig = async () => {
    reads += 1;
    if (reads > 1) throw new Error('GET /config failed (503)');
    return read();
  };
  await gladys.connect();
  assert.equal(reads, 2);
  // The configuration the SDK read on connection is used instead: not configured yet.
  assert.equal(gladys.fake.connectionStatus.connected, false);
});
