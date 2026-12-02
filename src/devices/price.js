// -----------------------------------------------------------------------------
// Device type: RABOT CONTRACT (dynamic tariff).
//
// One device per contract: the current and next price, the cheapest and the
// most expensive upcoming quarter-hour. Read-only sensors in EUR/kWh (gross),
// like the Home Assistant integration.
//
// The Rabot API is called every `poll_frequency` seconds; Gladys polls this
// device every minute, and each poll recomputes the values from the CACHED
// preview, so the price follows the quarter-hours without more requests.
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import {
  RabotError,
  currentSlot,
  fetchPrices,
  highestUpcoming,
  lowestUpcoming,
  nextSlot,
  toEuro,
} from '../rabot.js';

const DEVICE_TYPE = 'contract';
const logger = createLogger({ name: DEVICE_TYPE });

const FEATURE = {
  CURRENT: 'current_price',
  NEXT: 'next_price',
  LOWEST: 'lowest_price',
  HIGHEST: 'highest_price',
};

// Scene trigger keys, as declared in the manifest. Keys are forever.
export const CHEAP_PRICE_TRIGGER = 'cheap_price_started';
export const EXPENSIVE_PRICE_TRIGGER = 'expensive_price_started';

// Gladys-side poll tolerance: a refresh due within the next half-minute runs now.
const POLL_TOLERANCE_MS = DEVICE_POLL_FREQUENCIES.EVERY_MINUTES / 2;

// What the last poll knew (the module serves one contract).
const state = { slots: [], fetchedAt: 0, level: undefined };

/** Forget the cache (tests, and a change of contract or token). */
export function resetPriceState() {
  state.slots = [];
  state.fetchedAt = 0;
  state.level = undefined;
}

/** The cached preview, for the scene actions and the widget. */
export const cachedSlots = () => state.slots;

function platformId(config) {
  return config.contract_number;
}

/**
 * Call the API when the cache is older than `poll_frequency` (or `force`).
 * A failed call keeps serving the cache while it still covers the present.
 */
export async function refreshPreview(config, { force = false, fetchImpl, now = Date.now() } = {}) {
  const due = now - state.fetchedAt >= config.poll_frequency * 1000 - POLL_TOLERANCE_MS;
  if (!force && !due && state.slots.length > 0) {
    return false;
  }
  try {
    const { slots } = await fetchPrices(config, fetchImpl);
    state.slots = slots;
    state.fetchedAt = now;
    return true;
  } catch (err) {
    if (currentSlot(state.slots, now)) {
      logger.warn(`Price refresh failed, serving the cache: ${err.message}`);
      return false;
    }
    throw err;
  }
}

function levelOf(price, config) {
  if (price <= config.cheap_price_threshold) {
    return 'cheap';
  }
  if (price >= config.expensive_price_threshold) {
    return 'expensive';
  }
  return 'normal';
}

/** Publish the four prices computed from the cache, and fire the level triggers. */
export async function publishPrices(gladys, config, now = Date.now()) {
  const ids = gladys.externalIds(DEVICE_TYPE, platformId(config));
  const current = currentSlot(state.slots, now);
  if (!current) {
    logger.warn('The cached price preview does not cover the present moment');
    return;
  }
  const next = nextSlot(state.slots, now);
  const lowest = lowestUpcoming(state.slots, now);
  const highest = highestUpcoming(state.slots, now);
  const values = [
    [FEATURE.CURRENT, current],
    [FEATURE.NEXT, next],
    [FEATURE.LOWEST, lowest],
    [FEATURE.HIGHEST, highest],
  ];
  await gladys.publishStates(
    values
      .filter(([, slot]) => slot !== undefined)
      .map(([key, slot]) => ({
        device_feature_external_id: ids.feature(key),
        state: toEuro(slot.price),
      })),
  );

  // One event per TRANSITION into a level, never one per poll: the core admits
  // 300 events a minute. The first evaluation after a start only records the
  // level, so a restart does not replay an event the scenes already got.
  const level = levelOf(current.price, config);
  const previous = state.level;
  state.level = level;
  if (previous === undefined || previous === level) {
    return;
  }
  const trigger =
    level === 'cheap'
      ? CHEAP_PRICE_TRIGGER
      : level === 'expensive'
        ? EXPENSIVE_PRICE_TRIGGER
        : null;
  if (trigger) {
    await gladys.publishSceneEvent(trigger, {
      device: ids.device,
      price: current.price,
      ends_at: new Date(current.end).toISOString(),
    });
  }
}

export const price = {
  key: DEVICE_TYPE,

  sceneTriggers: [CHEAP_PRICE_TRIGGER, EXPENSIVE_PRICE_TRIGGER],

  deviceExternalId(gladys, config) {
    return gladys.externalIds(DEVICE_TYPE, platformId(config)).device;
  },

  buildDevice(gladys, config) {
    const ids = gladys.externalIds(DEVICE_TYPE, platformId(config));
    const feature = (key, name, keepHistory) => ({
      name,
      external_id: ids.feature(key),
      category: DEVICE_FEATURE_CATEGORIES.UNKNOWN,
      type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
      unit: DEVICE_FEATURE_UNITS.EURO,
      min: -5,
      max: 10,
      read_only: true,
      has_feedback: false,
      keep_history: keepHistory,
    });
    return {
      name: `Rabot ${config.contract_number}`,
      external_id: ids.device,
      // The user's own refresh interval is applied by refreshPreview.
      should_poll: true,
      poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
      features: [
        feature(FEATURE.CURRENT, 'Current price (EUR/kWh)', true),
        feature(FEATURE.NEXT, 'Next price (EUR/kWh)', true),
        feature(FEATURE.LOWEST, 'Lowest upcoming price (EUR/kWh)', false),
        feature(FEATURE.HIGHEST, 'Highest upcoming price (EUR/kWh)', false),
      ],
    };
  },

  actions: {
    // The "Test the connection" button of the Configuration screen.
    async test_connection(gladys, { config, fetchImpl }) {
      logger.info('Action test_connection -> live request to Rabot Energy');
      try {
        const { slots } = await fetchPrices(config, fetchImpl);
        return {
          en: `Connection OK: ${slots.length} price slots received.`,
          fr: `Connexion réussie : ${slots.length} créneaux de prix reçus.`,
          de: `Verbindung erfolgreich: ${slots.length} Preisintervalle empfangen.`,
          es: `Conexión correcta: ${slots.length} franjas de precio recibidas.`,
        };
      } catch (err) {
        if (!(err instanceof RabotError)) {
          throw err;
        }
        return CONNECTION_ERRORS[err.code] ?? CONNECTION_ERRORS.unavailable;
      }
    },
  },

  async onPoll(gladys, config, options) {
    await refreshPreview(config, options);
    await publishPrices(gladys, config, options?.now);
  },
};

const CONNECTION_ERRORS = {
  missing_token: {
    en: 'Enter your access token first.',
    fr: "Saisissez d'abord votre jeton d'accès.",
    de: 'Geben Sie zuerst Ihr Zugriffstoken ein.',
    es: 'Introduzca primero su token de acceso.',
  },
  unauthorized: {
    en: 'Rabot Energy refused the access token.',
    fr: "Rabot Energy a refusé le jeton d'accès.",
    de: 'Rabot Energy hat das Zugriffstoken abgelehnt.',
    es: 'Rabot Energy ha rechazado el token de acceso.',
  },
  contract: {
    en: 'The contract number does not match the access token.',
    fr: "Le numéro de contrat ne correspond pas au jeton d'accès.",
    de: 'Die Vertragsnummer passt nicht zum Zugriffstoken.',
    es: 'El número de contrato no coincide con el token de acceso.',
  },
  unreachable: {
    en: 'Rabot Energy is unreachable, check the internet connection.',
    fr: 'Rabot Energy est injoignable, vérifiez la connexion internet.',
    de: 'Rabot Energy ist nicht erreichbar, prüfen Sie die Internetverbindung.',
    es: 'Rabot Energy no responde, compruebe la conexión a internet.',
  },
  unavailable: {
    en: 'The Rabot Energy service is unavailable, try again later.',
    fr: 'Le service Rabot Energy est indisponible, réessayez plus tard.',
    de: 'Der Rabot-Energy-Dienst ist nicht verfügbar, versuchen Sie es später erneut.',
    es: 'El servicio de Rabot Energy no está disponible, inténtelo más tarde.',
  },
};
