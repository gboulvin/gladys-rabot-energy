import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { resetPriceState } from '../src/devices/price.js';
import { NOW, config, fakeFetch, newGladys } from './helpers.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const outputKeys = (key) =>
  manifest.scene_actions.find((a) => a.key === key).outputs.map((o) => o.key);

beforeEach(resetPriceState);

test('refresh_prices fetches, publishes and returns the declared outputs', async () => {
  const gladys = newGladys();
  const fetchImpl = fakeFetch();
  const outputs = await SCENE_ACTIONS.refresh_prices(gladys, { config, fetchImpl, now: NOW });
  assert.deepEqual(outputs, { current_price: 30, lowest_price: 10, highest_price: 41 });
  assert.deepEqual(Object.keys(outputs), outputKeys('refresh_prices'));
  assert.equal(gladys.fake.states.length, 4);
  // A second run forces a new call, whatever the cache age.
  await SCENE_ACTIONS.refresh_prices(gladys, { config, fetchImpl, now: NOW });
  assert.equal(fetchImpl.calls.length, 2);
});

test('refresh_prices fails the action when Rabot refuses the token', async () => {
  await assert.rejects(
    SCENE_ACTIONS.refresh_prices(newGladys(), {
      config,
      fetchImpl: fakeFetch({}, 401),
      now: NOW,
    }),
    { code: 'unauthorized' },
  );
});

test('find_cheapest_window returns the declared outputs', async () => {
  const outputs = await SCENE_ACTIONS.find_cheapest_window(newGladys(), {
    fields: { hours: 0.5 },
    config,
    fetchImpl: fakeFetch(),
    now: NOW,
  });
  assert.deepEqual(outputs, {
    found: true,
    starts_at: '2026-12-02T10:30:00.000Z',
    ends_at: '2026-12-02T11:00:00.000Z',
    starts_in_minutes: 25,
    average_price: 10.5,
  });
  assert.deepEqual(Object.keys(outputs).sort(), outputKeys('find_cheapest_window').sort());
});

test('find_cheapest_window reports found: false when the preview is too short', async () => {
  const outputs = await SCENE_ACTIONS.find_cheapest_window(newGladys(), {
    fields: { hours: 10 },
    config,
    fetchImpl: fakeFetch(),
    now: NOW,
  });
  assert.equal(outputs.found, false);
  assert.deepEqual(Object.keys(outputs).sort(), outputKeys('find_cheapest_window').sort());
});
