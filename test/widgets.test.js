import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { buildDiscoveredDevices } from '../src/devices/index.js';
import { resetPriceState } from '../src/devices/price.js';
import { PRICE_OVERVIEW_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { NOW, config, fakeFetch, newGladys, payload } from './helpers.js';
import { normalizeConfig } from '../src/config.js';

const widget = WIDGETS[PRICE_OVERVIEW_WIDGET];
const get = (gladys, options = {}) =>
  widget.get(gladys, {
    settings: {},
    language: 'en',
    units: 'metric',
    config,
    now: NOW,
    ...options,
  });

beforeEach(resetPriceState);

test('the widget content is rendered exactly as sent', async () => {
  const content = await get(newGladys(), { fetchImpl: fakeFetch() });
  assert.deepEqual(validateWidgetContent(content), []);
  const status = content.components.find((c) => c.type === 'status');
  assert.equal(status.items.length, 3);
});

test('the live tile references a feature the integration publishes', async () => {
  const gladys = newGladys();
  const content = await get(gladys, { fetchImpl: fakeFetch() });
  const ids = buildDiscoveredDevices(gladys, config)[0].features.map((f) => f.external_id);
  const tile = content.components.find((c) => c.device_feature);
  assert.ok(ids.includes(tile.device_feature));
});

test('without prices the widget still renders a valid content', async () => {
  const content = await get(newGladys(), { fetchImpl: fakeFetch({}, 503) });
  assert.deepEqual(validateWidgetContent(content), []);
});

test('without a contract the widget asks to configure the integration', async () => {
  const content = await get(newGladys(), { config: normalizeConfig() });
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components[0].type, 'text');
});

test('the refresh button fetches again and answers a short toast', async () => {
  const gladys = newGladys();
  const fetchImpl = fakeFetch(payload());
  const button = (await get(gladys, { fetchImpl })).components.find((c) => c.type === 'button');
  const message = await widget.action(gladys, {
    actionKey: button.action.key,
    params: {},
    settings: {},
    config,
    fetchImpl,
  });
  assert.ok(message.en.length <= 200);
  assert.equal(fetchImpl.calls.length, 2);
});

test('an unknown widget action fails, so the user sees the error', async () => {
  await assert.rejects(
    widget.action(newGladys(), { actionKey: 'unknown', params: {}, settings: {}, config }),
    /Unknown widget action/,
  );
});

test('refreshWidgets nudges every widget', () => {
  const gladys = newGladys();
  refreshWidgets(gladys);
  assert.deepEqual(gladys.fake.widgetRefreshes, Object.keys(WIDGETS));
});
