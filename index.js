// -----------------------------------------------------------------------------
// Entry point of the Gladys external integration: wires the SDK to the Rabot
// device, scene actions and widget. No business logic here. Handlers are
// registered BEFORE connect().
//
// The SDK reads GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN and
// GLADYS_INTEGRATION_SELECTOR from the environment by itself.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './src/config.js';
import {
  DEVICE_BLUEPRINTS,
  buildDiscoveredDevices,
  findBlueprintByDevice,
} from './src/devices/index.js';
import { RabotError } from './src/rabot.js';
import { resetPriceState } from './src/devices/price.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();

// Current configuration (hot-reloaded via onConfigUpdated).
let config = normalizeConfig();

// --- Discovery ----------------------------------------------------------------
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing discovered devices');
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
});

// --- Polling: once a minute, the price is recomputed from the cached preview --
gladys.onPoll(async (device) => {
  const blueprint = findBlueprintByDevice(gladys, device, config);
  if (!blueprint || typeof blueprint.onPoll !== 'function') {
    return;
  }
  await blueprint.onPoll(gladys, config);
  // The computed rows of the widget follow the price slots.
  refreshWidgets(gladys);
});

// --- Manifest actions (Configuration screen buttons) ---------------------------
for (const blueprint of DEVICE_BLUEPRINTS) {
  for (const [actionKey, handler] of Object.entries(blueprint.actions ?? {})) {
    gladys.onAction(actionKey, () => handler(gladys, { config }));
  }
}

// --- Scene actions --------------------------------------------------------------
for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, config }));
}

// --- Dashboard widgets ----------------------------------------------------------
for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, config }));
  if (typeof widget.action === 'function') {
    gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
      widget.action(gladys, { actionKey, params, settings, config }),
    );
  }
}

// Report the application-level status shown in the Configuration screen.
async function reportStatus() {
  if (!config.contract_number || !config.access_token) {
    await gladys.setConnectionStatus(false, {
      en: 'Enter the contract number and the access token.',
      fr: "Saisissez le numéro de contrat et le jeton d'accès.",
      de: 'Geben Sie Vertragsnummer und Zugriffstoken ein.',
      es: 'Introduzca el número de contrato y el token de acceso.',
    });
    return;
  }
  await gladys.setConnectionStatus(true);
}

async function applyConfig(newConfig) {
  const previous = config;
  config = newConfig;
  if (
    previous.contract_number !== config.contract_number ||
    previous.access_token !== config.access_token
  ) {
    resetPriceState();
  }
  // publishDiscoveredDevices is idempotent (upsert by external_id).
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
  await reportStatus();
  refreshWidgets(gladys);
}

gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  await applyConfig(normalizeConfig(newConfig));
});

gladys.on('connected', async () => {
  try {
    await applyConfig(normalizeConfig(await gladys.getConfig()));
  } catch (err) {
    // Never log the config: it holds the access token.
    logger.error(
      'Post-connection initialization failed',
      err instanceof RabotError ? err.message : err,
    );
    await gladys
      .setConnectionStatus(false, {
        en: 'Initialization failed, check the integration logs.',
        fr: "L'initialisation a échoué, consultez les logs de l'intégration.",
        de: 'Die Initialisierung ist fehlgeschlagen, siehe Protokolle der Integration.',
        es: 'La inicialización ha fallado, consulte los registros de la integración.',
      })
      .catch(() => {});
  }
});

// The SDK stops cleanly and exits with code 0 on SIGTERM/SIGINT.
gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

logger.info('Starting the Rabot Energy integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
