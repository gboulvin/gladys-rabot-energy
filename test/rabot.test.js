import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  API_BASE,
  RabotError,
  cheapestWindow,
  currentSlot,
  fetchPrices,
  highestUpcoming,
  lowestUpcoming,
  nextSlot,
  parseSlots,
  toEuro,
} from '../src/rabot.js';
import { NOW, config, fakeFetch, payload } from './helpers.js';

const slots = parseSlots(payload());

test('parseSlots reads UTC quarter-hours and drops slots without a price', () => {
  const body = payload();
  body.records.push({ moment: '2026-12-02 12:00', priceGross_inCentPerKwh: { value: null } });
  const parsed = parseSlots(body);
  assert.equal(parsed.length, 8);
  assert.equal(new Date(parsed[0].start).toISOString(), '2026-12-02T10:00:00.000Z');
  assert.equal(parsed[0].end - parsed[0].start, 15 * 60 * 1000);
  assert.deepEqual(parseSlots({}), []);
});

test('current, next, lowest and highest slots', () => {
  assert.equal(currentSlot(slots, NOW).price, 30);
  assert.equal(nextSlot(slots, NOW).price, 12);
  assert.equal(lowestUpcoming(slots, NOW).price, 10);
  assert.equal(highestUpcoming(slots, NOW).price, 41);
  // Past slots are ignored: after 10:15 the 30 ct slot is gone.
  assert.equal(highestUpcoming(slots, NOW + 15 * 60 * 1000).price, 41);
  assert.equal(currentSlot(slots, Date.parse('2026-12-02T15:00:00Z')), undefined);
});

test('cheapestWindow finds the cheapest run of consecutive slots', () => {
  // 30 minutes = 2 slots: 10 + 11 at 10:30.
  const window = cheapestWindow(slots, 0.5, NOW);
  assert.equal(new Date(window.start).toISOString(), '2026-12-02T10:30:00.000Z');
  assert.equal(window.average, 10.5);
  assert.equal(window.end - window.start, 30 * 60 * 1000);
  assert.equal(cheapestWindow(slots, 5, NOW), undefined, 'longer than the preview');
});

test('cheapestWindow never spans a gap in the preview', () => {
  const gap = parseSlots(payload()).filter((_, i) => i !== 3);
  const window = cheapestWindow(gap, 0.5, NOW);
  assert.ok(window.average > 10.5, 'the 10 + 11 pair is split by the gap');
});

test('toEuro converts ct/kWh to EUR/kWh', () => {
  assert.equal(toEuro(30.5), 0.305);
});

test('fetchPrices calls the API with the bearer token and the contract', async () => {
  const fetchImpl = fakeFetch();
  const { slots: received, contractNumber } = await fetchPrices(config, fetchImpl);
  assert.equal(received.length, 8);
  assert.equal(contractNumber, '1234567');
  const [{ url, init }] = fetchImpl.calls;
  assert.ok(url.startsWith(`${API_BASE}/energy-prices/average`));
  assert.ok(url.includes('contractNumber=1234567'));
  assert.equal(init.headers.Authorization, 'Bearer secret-token');
});

test('fetchPrices maps the failures to safe errors that never carry the token', async () => {
  const cases = [
    [401, 'unauthorized'],
    [403, 'unauthorized'],
    [404, 'contract'],
    [503, 'unavailable'],
    ['throw', 'unreachable'],
  ];
  for (const [status, code] of cases) {
    await assert.rejects(fetchPrices(config, fakeFetch({}, status)), (err) => {
      assert.ok(err instanceof RabotError);
      assert.equal(err.code, code);
      assert.ok(!err.message.includes('secret-token'));
      return true;
    });
  }
  await assert.rejects(fetchPrices({ ...config, access_token: '' }, fakeFetch()), {
    code: 'missing_token',
  });
});
