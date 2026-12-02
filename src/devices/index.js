// -----------------------------------------------------------------------------
// Device registry. Each device type lives in its own file and exposes:
//   - key, deviceExternalId(gladys, config), buildDevice(gladys, config): the
//     discovery payload (every feature carries name, min, max, read_only and
//     has_feedback);
//   - onPoll(gladys, config)  (optional): periodic read;
//   - actions                 (optional): manifest action handlers;
//   - sceneTriggers           (optional): the manifest `scene_triggers` keys the
//     device fires with `gladys.publishSceneEvent`.
// -----------------------------------------------------------------------------

import { price } from './price.js';

export const DEVICE_BLUEPRINTS = [price];

// Every scene trigger key the devices fire: each must be declared in the manifest.
export const SCENE_TRIGGER_KEYS = DEVICE_BLUEPRINTS.flatMap((bp) => bp.sceneTriggers ?? []);

/**
 * Discovery payload. Without a contract number there is no stable external id
 * (it is the platform id), so nothing is published until the user fills it in.
 */
export function buildDiscoveredDevices(gladys, config) {
  if (!config.contract_number) {
    return [];
  }
  return DEVICE_BLUEPRINTS.map((bp) => bp.buildDevice(gladys, config));
}

/** The blueprint owning a device, from its external_id (routes onPoll). */
export function findBlueprintByDevice(gladys, device, config) {
  if (!config.contract_number) {
    return undefined;
  }
  return DEVICE_BLUEPRINTS.find((bp) => bp.deviceExternalId(gladys, config) === device.external_id);
}
