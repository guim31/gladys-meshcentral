import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CONFIG,
  groupFilter,
  isConfigured,
  normalizeConfig,
  pollIntervalMs,
} from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig trims the address and the user, keeps the password as typed', () => {
  const config = normalizeConfig({
    meshcentral_url: ' https://mesh.example.com ',
    username: ' gladys ',
    password: ' secret ',
  });
  assert.equal(config.meshcentral_url, 'https://mesh.example.com');
  assert.equal(config.username, 'gladys');
  assert.equal(config.password, ' secret ');
  assert.ok(isConfigured(config));
  assert.ok(!isConfigured({ ...config, password: '' }));
});

test('normalizeConfig types booleans, intervals and languages', () => {
  const config = normalizeConfig({
    accept_self_signed: 'true',
    allow_power_actions: 'false',
    poll_interval: 300,
    language: 'de',
  });
  assert.equal(config.accept_self_signed, true);
  assert.equal(config.allow_power_actions, false);
  assert.equal(pollIntervalMs(config), 300000);
  assert.equal(config.language, 'de');
  const wrong = normalizeConfig({ poll_interval: '7', language: 'it' });
  assert.equal(wrong.poll_interval, '60');
  assert.equal(wrong.language, 'fr');
});

test('groupFilter: names separated by commas or semicolons, without case', () => {
  assert.deepEqual(groupFilter(normalizeConfig({ groups: ' Home ; Office,, ' })), [
    'home',
    'office',
  ]);
  assert.deepEqual(groupFilter(normalizeConfig()), []);
});
