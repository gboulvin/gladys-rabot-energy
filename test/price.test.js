import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEVICE_BLUEPRINTS,
  SCENE_TRIGGER_KEYS,
  buildDiscoveredDevices,
  findBlueprintByDevice,
} from '../src/devices/index.js';
import { price, resetPriceState } from '../src/devices/price.js';
import { NOW, config, fakeFetch, newGladys, payload } from './helpers.js';

beforeEach(resetPriceState);

test('the device carries a stable external id built from the contract number', () => {
  const gladys = newGladys();
  const [device] = buildDiscoveredDevices(gladys, config);
  assert.equal(device.external_id, gladys.externalIds('contract', '1234567').device);
  assert.equal(findBlueprintByDevice(gladys, device, config), price);
  assert.deepEqual(buildDiscoveredDevices(gladys, { ...config, contract_number: '' }), []);
});

test('every feature declares name, min, max, read_only and has_feedback', () => {
  const [device] = buildDiscoveredDevices(newGladys(), config);
  assert.equal(device.features.length, 4);
  for (const feature of device.features) {
    for (const key of ['name', 'min', 'max', 'read_only', 'has_feedback']) {
      assert.notEqual(feature[key], undefined, `${feature.external_id}: ${key}`);
    }
  }
});

test('the fake Gladys accepts the discovery payload', async () => {
  // The fake refuses a feature with a missing field, like the core does.
  const gladys = newGladys();
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
  assert.equal(gladys.fake.discoveredDevices.length, DEVICE_BLUEPRINTS.length);
});

test('onPoll publishes the four prices in EUR/kWh', async () => {
  const gladys = newGladys();
  const [device] = buildDiscoveredDevices(gladys, config);
  await price.onPoll(gladys, config, { fetchImpl: fakeFetch(), now: NOW });
  const value = (i) => gladys.fake.lastState(device.features[i].external_id);
  assert.equal(value(0), 0.3);
  assert.equal(value(1), 0.12);
  assert.equal(value(2), 0.1);
  assert.equal(value(3), 0.41);
});

test('the API is only called every poll_frequency, the prices still follow the slots', async () => {
  const gladys = newGladys();
  const [device] = buildDiscoveredDevices(gladys, config);
  const fetchImpl = fakeFetch();
  await price.onPoll(gladys, config, { fetchImpl, now: NOW });
  await price.onPoll(gladys, config, { fetchImpl, now: NOW + 16 * 60 * 1000 });
  assert.equal(fetchImpl.calls.length, 1);
  assert.equal(gladys.fake.lastState(device.features[0].external_id), 0.12);
  await price.onPoll(gladys, config, { fetchImpl, now: NOW + 31 * 60 * 1000 });
  assert.equal(fetchImpl.calls.length, 2);
});

test('a failed refresh serves the cache while it covers the present, else throws', async () => {
  const gladys = newGladys();
  await price.onPoll(gladys, config, { fetchImpl: fakeFetch(), now: NOW });
  const down = fakeFetch({}, 503);
  await price.onPoll(gladys, config, { fetchImpl: down, now: NOW + 31 * 60 * 1000 });
  assert.equal(down.calls.length, 1);
  resetPriceState();
  await assert.rejects(price.onPoll(gladys, config, { fetchImpl: down, now: NOW }), {
    code: 'unavailable',
  });
});

test('level triggers fire once per transition, never on the first read', async () => {
  const gladys = newGladys();
  const fetchImpl = fakeFetch();
  const at = (minutes) => ({ fetchImpl, now: NOW + minutes * 60 * 1000 });
  await price.onPoll(gladys, config, at(0)); // 30 ct: normal, first read
  assert.deepEqual(gladys.fake.sceneEvents, []);
  await price.onPoll(gladys, config, at(15)); // 12 ct: cheap
  await price.onPoll(gladys, config, at(16)); // still cheap: no repeat
  assert.deepEqual(
    gladys.fake.sceneEvents.map((e) => e.key),
    ['cheap_price_started'],
  );
  const { data } = gladys.fake.sceneEvents[0];
  assert.equal(data.price, 12);
  assert.equal(data.device, gladys.externalIds('contract', '1234567').device);
  await price.onPoll(gladys, config, at(60)); // 25 ct (11:05): normal
  await price.onPoll(gladys, config, at(80)); // 40 ct (11:25): expensive
  assert.deepEqual(
    gladys.fake.sceneEvents.map((e) => e.key),
    ['cheap_price_started', 'expensive_price_started'],
  );
});

test('test_connection answers in four languages and never throws for a Rabot error', async () => {
  const ok = await price.actions.test_connection(newGladys(), { config, fetchImpl: fakeFetch() });
  assert.match(ok.en, /8 price slots/);
  const refused = await price.actions.test_connection(newGladys(), {
    config,
    fetchImpl: fakeFetch(payload(), 401),
  });
  for (const lang of ['en', 'fr', 'de', 'es']) {
    assert.ok(refused[lang], `missing ${lang}`);
  }
  assert.ok(SCENE_TRIGGER_KEYS.length === 2);
});
