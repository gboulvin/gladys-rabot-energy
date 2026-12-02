// -----------------------------------------------------------------------------
// Rabot Energy cloud client + price maths.
//
// The service is the one the official Home Assistant integration uses:
//   GET {API_BASE}/energy-prices/average?contractNumber=...
//   Authorization: Bearer <access token>
// It answers the price preview of the contract in quarter-hour slots, gross, in
// ct/kWh. Nothing here touches Gladys: it is pure, so it is tested offline.
// -----------------------------------------------------------------------------

export const API_BASE = 'https://api.rabot-charge.de/api/home-assistant-service/v1';

export const SLOT_MS = 15 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 15_000;

/** Error whose message is safe to show to the user (never carries the token). */
export class RabotError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'RabotError';
    this.code = code;
  }
}

// `moment` is a UTC "YYYY-MM-DD HH:MM" string without time zone.
function parseMoment(moment) {
  if (typeof moment !== 'string') {
    return NaN;
  }
  return Date.parse(`${moment.trim().replace(' ', 'T')}:00Z`);
}

/**
 * Turn the API payload into sorted slots `{ start, end, price }` (ct/kWh,
 * gross). Slots without a price are dropped: they have nothing to show.
 */
export function parseSlots(payload) {
  const records = Array.isArray(payload?.records) ? payload.records : [];
  const slots = [];
  for (const record of records) {
    const start = parseMoment(record?.moment);
    const price = record?.priceGross_inCentPerKwh?.value;
    if (Number.isFinite(start) && typeof price === 'number' && Number.isFinite(price)) {
      slots.push({ start, end: start + SLOT_MS, price });
    }
  }
  return slots.sort((a, b) => a.start - b.start);
}

/**
 * Fetch the price preview. `fetchImpl` is injectable for the tests.
 * @returns {Promise<{ contractNumber: string, slots: object[] }>}
 */
export async function fetchPrices(config, fetchImpl = globalThis.fetch) {
  if (!config.access_token) {
    throw new RabotError('missing_token', 'No access token configured.');
  }
  const url = new URL(`${API_BASE}/energy-prices/average`);
  if (config.contract_number) {
    url.searchParams.set('contractNumber', config.contract_number);
  }
  let response;
  try {
    response = await fetchImpl(url, {
      headers: { Authorization: `Bearer ${config.access_token}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new RabotError('unreachable', 'The Rabot Energy service is unreachable.');
  }
  if (response.status === 401 || response.status === 403) {
    throw new RabotError('unauthorized', 'The access token was refused by Rabot Energy.');
  }
  if (response.status === 404) {
    throw new RabotError('contract', 'This contract number does not match the access token.');
  }
  if (!response.ok) {
    throw new RabotError('unavailable', `Rabot Energy answered HTTP ${response.status}.`);
  }
  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new RabotError('unavailable', 'Rabot Energy sent an unreadable answer.');
  }
  return {
    contractNumber: String(payload?.contractNumber ?? config.contract_number ?? ''),
    slots: parseSlots(payload),
  };
}

/** The slot containing `now`, or undefined when the preview does not cover it. */
export function currentSlot(slots, now = Date.now()) {
  return slots.find((slot) => slot.start <= now && now < slot.end);
}

/** The slot right after the current one (the next one when `now` is in a gap). */
export function nextSlot(slots, now = Date.now()) {
  return slots.find((slot) => slot.start > now);
}

// Slots from the current one (included) on.
function upcoming(slots, now) {
  return slots.filter((slot) => slot.end > now);
}

/** Cheapest slot among the current and the future ones (the earliest on a tie). */
export function lowestUpcoming(slots, now = Date.now()) {
  return upcoming(slots, now).reduce(
    (best, slot) => (!best || slot.price < best.price ? slot : best),
    undefined,
  );
}

/** Most expensive slot among the current and the future ones. */
export function highestUpcoming(slots, now = Date.now()) {
  return upcoming(slots, now).reduce(
    (best, slot) => (!best || slot.price > best.price ? slot : best),
    undefined,
  );
}

/**
 * Cheapest run of consecutive slots lasting `hours` (rounded up to quarter
 * hours), starting with the current slot or later: the best moment to charge
 * a car or run an appliance. Resolves undefined when the preview is too short.
 * @returns {{ start: number, end: number, average: number } | undefined}
 */
export function cheapestWindow(slots, hours, now = Date.now()) {
  const size = Math.max(1, Math.ceil((hours * 60 * 60 * 1000) / SLOT_MS));
  const candidates = upcoming(slots, now);
  let best;
  for (let i = 0; i + size <= candidates.length; i += 1) {
    const run = candidates.slice(i, i + size);
    const contiguous = run.every((slot, index) => index === 0 || slot.start === run[index - 1].end);
    if (contiguous) {
      const average = run.reduce((sum, slot) => sum + slot.price, 0) / size;
      if (!best || average < best.average) {
        best = { start: run[0].start, end: run[size - 1].end, average };
      }
    }
  }
  return best;
}

/** ct/kWh to EUR/kWh, rounded to 5 decimals (what Gladys stores). */
export const toEuro = (cents) => Math.round(cents * 1000) / 100000;
