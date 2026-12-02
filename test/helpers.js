// Shared test helpers: a canned Rabot API answer and a fake fetch. No network.
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { normalizeConfig } from '../src/config.js';

export const CONTRACT = '1234567';
export const config = normalizeConfig({
  contract_number: CONTRACT,
  access_token: 'secret-token',
});

// 2026-12-02 10:00 UTC, in the middle of the canned preview.
export const NOW = Date.parse('2026-12-02T10:05:00Z');

// Prices in ct/kWh from 10:00, one per quarter-hour.
const PRICES = [30, 12, 10, 11, 25, 40, 41, 20];

export function payload(prices = PRICES) {
  return {
    contractNumber: CONTRACT,
    records: prices.map((price, i) => {
      const minutes = 10 * 60 + i * 15;
      const hh = String(Math.floor(minutes / 60)).padStart(2, '0');
      const mm = String(minutes % 60).padStart(2, '0');
      return {
        moment: `2026-12-02 ${hh}:${mm}`,
        priceGross_inCentPerKwh: { value: price },
      };
    }),
  };
}

export function fakeFetch(body = payload(), status = 200) {
  const calls = [];
  const impl = async (url, init) => {
    calls.push({ url: String(url), init });
    if (status === 'throw') {
      throw new Error('network down');
    }
    return { ok: status >= 200 && status < 300, status, json: async () => body };
  };
  impl.calls = calls;
  return impl;
}

export const newGladys = () => createFakeGladys();
