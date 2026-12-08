// -----------------------------------------------------------------------------
// The integration, wired to a Gladys SDK instance: every handler is registered
// here, before connect(). index.js only creates the SDK client and connects;
// the tests drive this function with the SDK's fake Gladys.
// -----------------------------------------------------------------------------

import { logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './config.js';
import { slotOf } from './devices.js';
import { Hub, WIDGET_KEY } from './hub.js';
import { ACTIONS, SCENE_ACTIONS } from './scenes.js';
import { STATUS, fill } from './texts.js';
import { WIDGETS } from './widgets.js';

/**
 * @param {Object} gladys GladysIntegration (or the fake Gladys of the tests).
 * @param {Object} [options] Hub options: `{ fetch, timings }` (tests).
 * @returns {{ hub: Hub, stop: Function }}
 */
export function registerHandlers(gladys, options = {}) {
  const hub = new Hub(gladys, options);

  async function applyConfig(raw) {
    const config = normalizeConfig(raw);
    hub.configure(config);
    if (config.invalid.length > 0) {
      const slots = config.invalid.join(', ');
      logger.warn(`Address not understood for player ${slots}`);
      await gladys
        .setConnectionStatus(false, fill(STATUS.invalid_address, { slots }))
        .catch(() => {});
    } else if (config.invalidKeys.length > 0) {
      const slots = config.invalidKeys.join(', ');
      logger.warn(`Player key not understood for player ${slots}`);
      await gladys.setConnectionStatus(false, fill(STATUS.invalid_key, { slots })).catch(() => {});
    } else {
      await gladys.setConnectionStatus(true).catch(() => {});
    }
    await hub.publishDevices();
    await hub.refreshAll();
    // A new interval applies at once.
    if (hub.timer) {
      hub.startPolling();
    }
  }

  gladys.onScanRequest(async () => {
    logger.info('Scan requested');
    await hub.publishDevices();
    await hub.refreshAll();
  });

  gladys.onConfigUpdated(async (config) => {
    logger.info('Configuration updated');
    await applyConfig(config);
  });

  gladys.onSetValue((device, feature, value) => hub.setValue(device, feature, value));

  // Fallback only: the devices are published with should_poll false.
  gladys.onPoll(async (device) => {
    await hub.refresh(hub.playerOf(device));
  });

  // The core dropped the states published before the device existed; the SDK
  // forgot what it had published for it: everything goes again.
  gladys.onDeviceCreated(async (device) => {
    const player = hub.players.get(slotOf(gladys, device?.external_id));
    if (player) {
      player.fullPublishAt = null;
      await hub.refresh(player);
    }
    gladys.requestWidgetRefresh(WIDGET_KEY);
  });
  gladys.onDeviceUpdated(() => gladys.requestWidgetRefresh(WIDGET_KEY));
  gladys.onDeviceDeleted(() => gladys.requestWidgetRefresh(WIDGET_KEY));

  for (const [key, handler] of Object.entries(ACTIONS)) {
    gladys.onAction(key, (fields) => handler(hub, fields));
  }
  for (const [key, handler] of Object.entries(SCENE_ACTIONS)) {
    gladys.onSceneAction(key, (fields) => handler(hub, fields));
  }
  for (const [key, widget] of Object.entries(WIDGETS)) {
    gladys.onWidgetGet(key, (request) => widget.get(hub, request));
    gladys.onWidgetAction(key, (actionKey, _params, extra) => widget.action(hub, actionKey, extra));
  }

  gladys.on('connected', async () => {
    try {
      await applyConfig(await gladys.getConfig());
    } catch (err) {
      logger.error('Post-connection initialization failed', err);
    }
    hub.startPolling();
  });

  return {
    hub,
    stop() {
      hub.stopPolling();
    },
  };
}
