// -----------------------------------------------------------------------------
// The players of the integration: their status, read every few seconds by an
// internal timer (the devices are published with `should_poll: false`: the
// core never polls them, Gladys#3198), the commands, the scene events.
//
// Only changes leave the container: publishNowPlaying diffs the playback
// snapshot (the position is a sample the dashboard extrapolates),
// publishChangedStates the power switch and the status text; everything is
// sent again every 6 hours (heartbeat) and when the device is created.
//
// Readings and commands of one player run one at a time (exclusive): a
// reading never interleaves with a command, and two power commands never
// both decide from the same state (the POWER toggle would undo the first).
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { KEYS, PanasonicClient, PanasonicError } from './panasonic/client.js';
import {
  BUTTONS,
  buildDevice,
  defaultName,
  deviceIds,
  featureKeyOf,
  isLoaded,
  isOn,
  modeOf,
  nowPlayingOf,
  otherStates,
  slotOf,
} from './devices.js';
import { ActionFailure, ERRORS, fill } from './texts.js';

const logger = createLogger({ name: 'panasonic-bluray' });

export const WIDGET_KEY = 'remote';
export const SCENE_TRIGGER = { STARTED: 'playback_started', STOPPED: 'playback_stopped' };

/** Consecutive missed readings before a player is considered off. */
export const MISSES_BEFORE_OFFLINE = 2;

/** Unchanged states are re-sent every 6 hours (the front flags values older than 48 h). */
const HEARTBEAT_MS = 6 * 60 * 60 * 1000;

export const DEFAULT_TIMINGS = {
  pollInterval: 5000, // replaced by the `poll_seconds` setting
  requestTimeout: 4000,
  followUp: 3000, // re-read after a power command: the player takes a moment
};

export class Hub {
  /**
   * @param {Object} gladys SDK instance.
   * @param {Object} [options]
   * @param {Function} [options.fetch] fetch implementation (tests).
   * @param {Object} [options.timings] DEFAULT_TIMINGS overrides (tests).
   * @param {Function} [options.now] Clock, in ms (tests).
   */
  constructor(gladys, { fetch = globalThis.fetch, timings = {}, now = () => Date.now() } = {}) {
    this.gladys = gladys;
    this.fetch = fetch;
    this.now = now;
    this.timings = { ...DEFAULT_TIMINGS, ...timings };
    // A test that sets the interval keeps it whatever the configuration says.
    this.fixedInterval = timings.pollInterval !== undefined;
    this.players = new Map();
    this.language = 'fr';
    this.timer = null;
    this.followUps = new Set();
    this.widgetSignature = '';
  }

  /** Applies a normalized config; keeps the status of a player whose settings did not change. */
  configure({ players, language, pollSeconds }) {
    this.language = language;
    if (!this.fixedInterval && pollSeconds) {
      this.timings.pollInterval = pollSeconds * 1000;
    }
    const next = new Map();
    for (const { slot, host, playerKey } of players) {
      const previous = this.players.get(slot);
      next.set(
        slot,
        previous?.host === host && previous.playerKey === playerKey
          ? previous
          : {
              slot,
              host,
              playerKey,
              client: new PanasonicClient({
                host,
                playerKey,
                fetch: this.fetch,
                timeout: this.timings.requestTimeout,
              }),
              status: null,
              reachable: null,
              lastError: null,
              busy: null,
              queue: Promise.resolve(),
              misses: 0,
              fullPublishAt: null,
            },
      );
    }
    this.players = next;
  }

  /** The devices of the configured players, in the language of the names. */
  buildDevices() {
    return [...this.players.values()].map((player) =>
      buildDevice(this.gladys, player, this.language),
    );
  }

  async publishDevices() {
    await this.gladys.publishDiscoveredDevices(this.buildDevices());
  }

  isCreated(slot) {
    const id = deviceIds(this.gladys, slot).device;
    return (this.gladys.devices ?? []).some((device) => device.external_id === id);
  }

  /** The name the user gave the device in Gladys, else the default one. */
  nameOf(player) {
    const id = deviceIds(this.gladys, player.slot).device;
    const created = (this.gladys.devices ?? []).find((device) => device.external_id === id);
    return created?.name || defaultName(player.slot);
  }

  /** The player of a device (or device external id), or an ActionFailure. */
  playerOf(deviceOrId) {
    const externalId = typeof deviceOrId === 'string' ? deviceOrId : deviceOrId?.external_id;
    const player = this.players.get(slotOf(this.gladys, externalId));
    if (!player) {
      throw new ActionFailure(ERRORS.unknown_device);
    }
    return player;
  }

  /** A PanasonicError, in the user's words. */
  failure(player, err) {
    if (err instanceof ActionFailure) {
      return err;
    }
    let code = 'unreachable';
    const values = { name: this.nameOf(player) };
    if (err instanceof PanasonicError) {
      if (err.code === 'http') {
        code = 'forbidden';
        values.status = err.status;
      } else if (err.code === 'refused' || err.code === 'invalid') {
        code = 'refused';
      } else if (err.code === 'nonce') {
        code = 'nonce';
      }
    }
    return new ActionFailure(fill(ERRORS[code], values));
  }

  /**
   * Runs `fn` once the previous reading or command of the player is over.
   *
   * @param {Object} player The player.
   * @param {Function} fn `() => Promise`.
   * @returns {Promise} What `fn` resolves.
   */
  exclusive(player, fn) {
    const result = player.queue.then(fn);
    player.queue = result.catch(() => {});
    return result;
  }

  // --- Reading ---------------------------------------------------------------------

  /** Reads one player and publishes what changed. Never throws. */
  async refresh(player) {
    if (player.busy) {
      return player.busy;
    }
    player.busy = this.exclusive(player, async () => {
      let status = null;
      try {
        status = await player.client.status();
        player.lastError = null;
      } catch (err) {
        player.lastError = err;
        logger.debug(`Status of player ${player.slot}: ${err.message}`);
      }
      if (status === null && player.reachable && player.misses + 1 < MISSES_BEFORE_OFFLINE) {
        // One missed reading (Wi-Fi, a busy player) is not an outage: keep the
        // last status, no event, no log.
        player.misses += 1;
        return;
      }
      await this.apply(player, status);
    }).finally(() => {
      player.busy = null;
    });
    return player.busy;
  }

  async refreshAll() {
    await Promise.all([...this.players.values()].map((player) => this.refresh(player)));
  }

  /**
   * Records a status (null: the player does not answer), fires the scene
   * events and publishes the states of a created device.
   */
  async apply(player, status) {
    const previous = player.status;
    const wasReachable = player.reachable;
    player.reachable = status !== null;
    player.status = status;
    player.misses = 0;

    if (wasReachable !== player.reachable) {
      const name = this.nameOf(player);
      if (player.reachable) {
        logger.info(`${name} answers`);
      } else if (wasReachable !== null || this.isCreated(player.slot)) {
        // A player in standby without Quick Start does not answer: not an error.
        const why = player.lastError?.code === 'http' ? `HTTP ${player.lastError.status}` : 'off';
        logger.info(`${name} does not answer (${why})`);
      }
    }

    // No event on the first reading: what plays at start-up did not just start.
    if (wasReachable !== null) {
      await this.fireSceneEvents(player, previous, status);
    }

    if (this.isCreated(player.slot)) {
      await this.publishStates(player);
    }
    this.nudgeWidget();
  }

  async publishStates(player) {
    const ids = deviceIds(this.gladys, player.slot);
    // The music states have no heartbeat of their own: forgetting what was
    // published sends everything again (also right after the creation).
    const now = this.now();
    if (player.fullPublishAt === null || now - player.fullPublishAt >= HEARTBEAT_MS) {
      this.gladys.forgetPublishedStates(ids.device);
      player.fullPublishAt = now;
    }
    try {
      await this.gladys.publishChangedStates(
        otherStates(this.gladys, player.slot, player.status, this.language),
        { heartbeat: HEARTBEAT_MS },
      );
      await this.gladys.publishNowPlaying(ids.device, nowPlayingOf(player.status));
      player.publishFailing = false;
    } catch (err) {
      // One warning per outage, not one per reading.
      logger[player.publishFailing ? 'debug' : 'warn'](`States not published: ${err.message}`);
      player.publishFailing = true;
    }
  }

  async fireSceneEvents(player, previous, status) {
    const wasLoaded = isLoaded(previous);
    const loaded = isLoaded(status);
    if (wasLoaded === loaded) {
      return;
    }
    const key = loaded ? SCENE_TRIGGER.STARTED : SCENE_TRIGGER.STOPPED;
    const data = {
      device: deviceIds(this.gladys, player.slot).device,
      player: this.nameOf(player),
    };
    logger.debug(`Scene event ${key} on ${data.player}`);
    try {
      await this.gladys.publishSceneEvent(key, data);
      this.sceneEventsFailing = false;
    } catch (err) {
      logger[this.sceneEventsFailing ? 'debug' : 'warn'](`Scene event not sent: ${err.message}`);
      this.sceneEventsFailing = true;
    }
  }

  /** Asks the dashboards to re-pull the widget when what it shows changed. */
  nudgeWidget() {
    const signature = JSON.stringify(
      [...this.players.values()].map(({ slot, status }) => [
        slot,
        modeOf(status),
        status?.duration ?? null,
      ]),
    );
    if (signature !== this.widgetSignature) {
      this.widgetSignature = signature;
      this.gladys.requestWidgetRefresh(WIDGET_KEY);
    }
  }

  startPolling() {
    this.stopPolling();
    this.timer = setInterval(() => {
      this.refreshAll().catch((err) => logger.debug(`Polling: ${err.message}`));
    }, this.timings.pollInterval);
    this.timer.unref?.();
  }

  stopPolling() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    for (const timeout of this.followUps) {
      clearTimeout(timeout);
    }
    this.followUps.clear();
  }

  /** Re-reads a player a moment after a slow command (power). */
  followUp(player) {
    const timeout = setTimeout(() => {
      this.followUps.delete(timeout);
      this.refresh(player).catch(() => {});
    }, this.timings.followUp);
    timeout.unref?.();
    this.followUps.add(timeout);
  }

  // --- Commands --------------------------------------------------------------------

  /**
   * Runs a command on a player, then reads it and applies its status. To be
   * called within `exclusive`.
   *
   * @param {Object} player The player.
   * @param {Function} run `(client) => Promise`.
   */
  async run(player, run) {
    try {
      await run(player.client);
    } catch (err) {
      throw this.failure(player, err);
    }
    let status = null;
    try {
      status = await player.client.status();
    } catch (err) {
      player.lastError = err;
    }
    // The command went through: a failed reading after it changes nothing yet.
    if (status !== null) {
      await this.apply(player, status);
    }
  }

  /** Reads the player now; fails in red when it does not answer. */
  async readNow(player) {
    try {
      return await player.client.status();
    } catch (err) {
      throw this.failure(player, err);
    }
  }

  requireLoaded(player, status) {
    if (!isLoaded(status)) {
      throw new ActionFailure(fill(ERRORS.nothing_playing, { name: this.nameOf(player) }));
    }
  }

  /**
   * Turns the player on or off with the discrete keys. A model that refuses
   * them gets the POWER toggle, only when a fresh reading says it is still in
   * the opposite state (never on a guess). Within `exclusive`.
   *
   * @returns {Promise<boolean>} false when the player was already in that state.
   */
  async power(player, on) {
    const status = await this.readNow(player);
    if (isOn(status) === on) {
      await this.apply(player, status);
      return false;
    }
    await this.run(player, async (client) => {
      try {
        await client.sendKey(on ? KEYS.power_on : KEYS.power_off);
      } catch (err) {
        if (!(err instanceof PanasonicError && err.code === 'refused')) {
          throw err;
        }
        if (isOn(await client.status()) === on) {
          return;
        }
        await client.sendKey(KEYS.power);
      }
    });
    this.followUp(player);
    return true;
  }

  /** Presses a key of KEYS (by the integration's key name). */
  async pressKey(player, name) {
    if (name === 'power_on' || name === 'power_off') {
      return this.power(player, name === 'power_on');
    }
    const key = KEYS[name];
    if (!key) {
      throw new ActionFailure(ERRORS.unknown_key);
    }
    await this.run(player, (client) => client.sendKey(key));
  }

  /** The commands of the feature keys (setValue, widget). */
  async command(player, key, value) {
    switch (key) {
      case 'power':
        return this.power(player, Number(value) === 1);
      case 'playback_state':
        if (Number(value) === 2) {
          return this.command(player, 'stop');
        }
        return this.command(player, Number(value) === 1 ? 'play' : 'pause');
      case 'pause': {
        this.requireLoaded(player, await this.readNow(player));
        return this.run(player, (client) => client.sendKey(KEYS.pause));
      }
      default: {
        const button = BUTTONS[key];
        if (!button) {
          throw new ActionFailure(ERRORS.unknown_key);
        }
        return this.run(player, (client) => client.sendKey(button.key));
      }
    }
  }

  /** One info line per user action (device control, widget, scene). */
  logAction(player, what) {
    logger.info(`${this.nameOf(player)}: ${what}`);
  }

  async setValue(device, feature, value) {
    const player = this.playerOf(device);
    const key = featureKeyOf(feature.external_id);
    this.logAction(player, `${key} = ${value}`);
    await this.exclusive(player, () => this.command(player, key, value));
  }
}
