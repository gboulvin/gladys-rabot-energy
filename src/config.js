// -----------------------------------------------------------------------------
// Integration configuration.
//
// Filled in by the user in Gladys from the `config_schema` of the manifest. The
// SDK fetches it (`gladys.getConfig()`) and notifies every change
// (`gladys.onConfigUpdated()`). This module provides the defaults and
// normalizes the received object, so the rest of the code never meets
// `undefined` or a number typed as a string.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values of the manifest.
export const DEFAULT_CONFIG = {
  contract_number: '',
  access_token: '',
  // Seconds between two calls to the Rabot API. Gladys polls once a minute and
  // the price of the current quarter-hour is computed from the cached preview,
  // so a slow refresh does not delay the price changes.
  poll_frequency: 1800,
  // Thresholds in ct/kWh (gross), that fire the scene triggers.
  cheap_price_threshold: 15,
  expensive_price_threshold: 35,
};

export const MIN_POLL_FREQUENCY = 300;

const toNumber = (value, fallback) => {
  const number = Number(value ?? fallback);
  return Number.isFinite(number) ? number : fallback;
};

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    contract_number: String(raw.contract_number ?? '').trim(),
    access_token: String(raw.access_token ?? '').trim(),
    // The API is public cloud: never hammer it, whatever the form says.
    poll_frequency: Math.max(
      MIN_POLL_FREQUENCY,
      toNumber(raw.poll_frequency, DEFAULT_CONFIG.poll_frequency),
    ),
    cheap_price_threshold: toNumber(
      raw.cheap_price_threshold,
      DEFAULT_CONFIG.cheap_price_threshold,
    ),
    expensive_price_threshold: toNumber(
      raw.expensive_price_threshold,
      DEFAULT_CONFIG.expensive_price_threshold,
    ),
  };
}
