import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG, MIN_POLL_FREQUENCY } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig trims the credentials', () => {
  const config = normalizeConfig({ contract_number: ' 123 ', access_token: ' tok\n' });
  assert.equal(config.contract_number, '123');
  assert.equal(config.access_token, 'tok');
});

test('normalizeConfig coerces numeric strings coming from a form', () => {
  const config = normalizeConfig({ poll_frequency: '600', cheap_price_threshold: '12.5' });
  assert.equal(config.poll_frequency, 600);
  assert.equal(config.cheap_price_threshold, 12.5);
});

test('normalizeConfig falls back to the default for garbage and enforces the minimum interval', () => {
  assert.equal(
    normalizeConfig({ expensive_price_threshold: 'abc' }).expensive_price_threshold,
    DEFAULT_CONFIG.expensive_price_threshold,
  );
  assert.equal(normalizeConfig({ poll_frequency: 10 }).poll_frequency, MIN_POLL_FREQUENCY);
});
