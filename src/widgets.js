// -----------------------------------------------------------------------------
// Dashboard widgets (manifest `widgets`, SDK v0.14+, Gladys 5.1+).
//
// `get` returns a declarative content the core renders; `action` handles a
// tapped `button`. Contents are checked in the tests with `validateWidgetContent`.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { buildDiscoveredDevices } from './devices/index.js';
import { cachedSlots, publishPrices, refreshPreview } from './devices/price.js';
import { currentSlot, highestUpcoming, lowestUpcoming, nextSlot } from './rabot.js';

const logger = createLogger({ name: 'widgets' });

// Widget key, as declared in the manifest. Keys are forever.
export const PRICE_OVERVIEW_WIDGET = 'price_overview';

const ACTIONS = { REFRESH: 'refresh' };

// "HH:MM" in the dashboard user's time zone is not known to the integration:
// the container runs in UTC, so show the date-time in UTC and say so.
const clock = (ms) => `${new Date(ms).toISOString().slice(11, 16)} UTC`;
const cents = (price) => `${price.toFixed(2)} ct`;

export const WIDGETS = {
  [PRICE_OVERVIEW_WIDGET]: {
    async get(gladys, { config, fetchImpl, now = Date.now() }) {
      logger.debug(`onWidgetGet <- ${PRICE_OVERVIEW_WIDGET}`);
      if (!config.contract_number) {
        return {
          ttl_seconds: 300,
          components: [
            {
              type: 'text',
              text: {
                en: 'Enter your contract number and access token in the integration settings.',
                fr: "Saisissez votre numéro de contrat et votre jeton d'accès dans les réglages de l'intégration.",
                de: 'Geben Sie Vertragsnummer und Zugriffstoken in den Einstellungen der Integration ein.',
                es: 'Introduzca su número de contrato y su token de acceso en los ajustes de la integración.',
              },
            },
          ],
        };
      }
      // Fill an empty cache (a restart): the poll will do it within a minute.
      await refreshPreview(config, { fetchImpl, now }).catch((err) =>
        logger.warn(`Widget refresh failed: ${err.message}`),
      );
      const slots = cachedSlots();
      const current = currentSlot(slots, now);
      const next = nextSlot(slots, now);
      const lowest = lowestUpcoming(slots, now);
      const highest = highestUpcoming(slots, now);

      // The current price is a LIVE tile bound to the published feature.
      const device = buildDiscoveredDevices(gladys, config)[0];
      const components = [
        {
          type: 'value',
          label: {
            en: 'Current price',
            fr: 'Prix actuel',
            de: 'Aktueller Preis',
            es: 'Precio actual',
          },
          icon: 'zap',
          device_feature: device.features[0].external_id,
        },
      ];
      if (current) {
        const rows = [];
        const row = (label, slot, color) => {
          if (slot) {
            rows.push({ label, value: `${cents(slot.price)} · ${clock(slot.start)}`, color });
          }
        };
        row(
          { en: 'Next', fr: 'Suivant', de: 'Nächster', es: 'Siguiente' },
          next,
          WIDGET_COLORS.NEUTRAL,
        );
        row(
          { en: 'Lowest', fr: 'Plus bas', de: 'Niedrigster', es: 'Más bajo' },
          lowest,
          WIDGET_COLORS.SUCCESS,
        );
        row(
          { en: 'Highest', fr: 'Plus haut', de: 'Höchster', es: 'Más alto' },
          highest,
          WIDGET_COLORS.DANGER,
        );
        components.push({ type: 'status', items: rows });
      } else {
        components.push({
          type: 'text',
          text: {
            en: 'No price available right now.',
            fr: 'Aucun prix disponible pour le moment.',
            de: 'Derzeit ist kein Preis verfügbar.',
            es: 'No hay precio disponible por ahora.',
          },
        });
      }
      components.push({
        type: 'button',
        label: { en: 'Refresh', fr: 'Actualiser', de: 'Aktualisieren', es: 'Actualizar' },
        icon: 'refresh-cw',
        style: 'secondary',
        action: { key: ACTIONS.REFRESH },
      });
      // The slot changes every 15 minutes: a short TTL keeps the rows fresh.
      return { ttl_seconds: 300, components };
    },

    async action(gladys, { actionKey, config, fetchImpl }) {
      logger.info(`onWidgetAction <- ${PRICE_OVERVIEW_WIDGET}.${actionKey}`);
      if (actionKey === ACTIONS.REFRESH) {
        await refreshPreview(config, { force: true, fetchImpl });
        await publishPrices(gladys, config);
        return {
          en: 'Prices refreshed.',
          fr: 'Prix actualisés.',
          de: 'Preise aktualisiert.',
          es: 'Precios actualizados.',
        };
      }
      // Throwing acks the action as failed: the message reaches the user.
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/** Nudge every widget: the core re-pulls it now instead of waiting for the TTL. */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
