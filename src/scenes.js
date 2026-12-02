// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`, SDK v0.14+, Gladys 5.1+).
//
// Handlers are keyed by the manifest `key`; index.js registers each with
// `gladys.onSceneAction`. `fields` arrive resolved, the returned object holds
// the declared scalar `outputs`. Throwing fails this action only.
//
// Never fire a scene event as a consequence of an action: a scene bound to it
// would loop. publishPrices does fire the level triggers, but only on a real
// change of price level, which a refresh does not cause by itself.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { cachedSlots, publishPrices, refreshPreview } from './devices/price.js';
import { cheapestWindow, currentSlot, highestUpcoming, lowestUpcoming } from './rabot.js';

const logger = createLogger({ name: 'scenes' });

const round = (value) => Math.round(value * 1000) / 1000;

export const SCENE_ACTIONS = {
  // Fetch the preview now and republish the prices. Outputs are in ct/kWh.
  async refresh_prices(gladys, { config, fetchImpl, now = Date.now() }) {
    logger.info('Scene action refresh_prices');
    await refreshPreview(config, { force: true, fetchImpl, now });
    await publishPrices(gladys, config, now);
    const slots = cachedSlots();
    const current = currentSlot(slots, now);
    return {
      current_price: current ? round(current.price) : null,
      lowest_price: round(lowestUpcoming(slots, now)?.price ?? 0),
      highest_price: round(highestUpcoming(slots, now)?.price ?? 0),
    };
  },

  // Best moment to run something for `hours` hours (EV charge, appliance).
  async find_cheapest_window(gladys, { fields, config, fetchImpl, now = Date.now() }) {
    logger.info(`Scene action find_cheapest_window <- ${fields.hours} h`);
    await refreshPreview(config, { fetchImpl, now });
    const window = cheapestWindow(cachedSlots(), Number(fields.hours), now);
    if (!window) {
      return { found: false, starts_at: '', ends_at: '', starts_in_minutes: 0, average_price: 0 };
    }
    return {
      found: true,
      starts_at: new Date(window.start).toISOString(),
      ends_at: new Date(window.end).toISOString(),
      // 0 when the window is the one running now.
      starts_in_minutes: Math.max(0, Math.round((window.start - now) / 60_000)),
      average_price: round(window.average),
    };
  },
};
