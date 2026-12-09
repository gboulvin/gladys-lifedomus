import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CONFIG,
  MIN_POLL_FREQUENCY,
  isConfigured,
  normalizeConfig,
} from '../src/config.js';

test('an empty config gets the defaults and is not usable', () => {
  const config = normalizeConfig();
  assert.equal(config.poll_frequency, DEFAULT_CONFIG.poll_frequency);
  assert.equal(isConfigured(config), false);
});

test('values are trimmed, and the poll frequency is a number above the minimum', () => {
  const config = normalizeConfig({
    host: ' 192.168.1.50 ',
    site_key: 'SITE_1',
    user_key: 'USER_1',
    password: 'pw',
    poll_frequency: '5',
  });
  assert.equal(config.host, '192.168.1.50');
  assert.equal(config.poll_frequency, MIN_POLL_FREQUENCY);
  assert.equal(isConfigured(config), true);
  assert.equal(
    normalizeConfig({ poll_frequency: 'abc' }).poll_frequency,
    DEFAULT_CONFIG.poll_frequency,
  );
});
