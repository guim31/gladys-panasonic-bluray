// -----------------------------------------------------------------------------
// A Panasonic Blu-ray player → one Gladys device, and its status → feature
// states.
//
// The device is keyed by its configuration slot (1 to 3): the protocol gives
// no serial number, and the device must exist while the player is off.
// Feature keys are forever.
//
// Gladys 5.3 music player (capabilities/music.md): playback state, duration
// and position carry the SDK's `${device}:${type}` ids and are published by
// publishNowPlaying (nowPlayingOf); the position is read-only (the protocol
// has no seek). The power switch and the screen text go through
// publishChangedStates (otherStates). The remote keys are push buttons.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES as CAT,
  DEVICE_FEATURE_TYPES as TYPE,
  DEVICE_FEATURE_UNITS as UNIT,
  MUSIC_PLAYBACK_STATE,
} from '@gladysassistant/integration-sdk';
import { KEYS, LOADED_MODES } from './panasonic/client.js';
import { MODE_LABELS, NAMES, pick } from './texts.js';

export const DEVICE_TYPE = 'panasonic-bluray';
export const PARAM_HOST = 'PANASONIC_BLURAY_HOST';
export const DEFAULT_NAME = 'Panasonic Blu-ray';

/** Upper bound of duration and position, in seconds (display bound only). */
export const MAX_SECONDS = 86_400;

/** The push buttons: feature key → Gladys type and the remote key it presses. */
export const BUTTONS = {
  play: { category: CAT.MUSIC, type: TYPE.MUSIC.PLAY, key: KEYS.play },
  pause: { category: CAT.MUSIC, type: TYPE.MUSIC.PAUSE, key: KEYS.pause },
  stop: { category: CAT.TELEVISION, type: TYPE.TELEVISION.STOP, key: KEYS.stop },
  previous: { category: CAT.MUSIC, type: TYPE.MUSIC.PREVIOUS, key: KEYS.previous },
  next: { category: CAT.MUSIC, type: TYPE.MUSIC.NEXT, key: KEYS.next },
  rewind: { category: CAT.TELEVISION, type: TYPE.TELEVISION.REWIND, key: KEYS.rewind },
  forward: { category: CAT.TELEVISION, type: TYPE.TELEVISION.FORWARD, key: KEYS.forward },
  up: { category: CAT.TELEVISION, type: TYPE.TELEVISION.UP, key: KEYS.up },
  down: { category: CAT.TELEVISION, type: TYPE.TELEVISION.DOWN, key: KEYS.down },
  left: { category: CAT.TELEVISION, type: TYPE.TELEVISION.LEFT, key: KEYS.left },
  right: { category: CAT.TELEVISION, type: TYPE.TELEVISION.RIGHT, key: KEYS.right },
  enter: { category: CAT.TELEVISION, type: TYPE.TELEVISION.ENTER, key: KEYS.enter },
  return: { category: CAT.TELEVISION, type: TYPE.TELEVISION.RETURN, key: KEYS.return },
  menu: { category: CAT.TELEVISION, type: TYPE.TELEVISION.MENU, key: KEYS.top_menu },
  tools: { category: CAT.TELEVISION, type: TYPE.TELEVISION.TOOLS, key: KEYS.pop_up_menu },
  info: { category: CAT.TELEVISION, type: TYPE.TELEVISION.INFO, key: KEYS.info },
  exit: { category: CAT.TELEVISION, type: TYPE.TELEVISION.EXIT, key: KEYS.exit },
};

export function deviceIds(gladys, slot) {
  return gladys.externalIds(DEVICE_TYPE, String(slot));
}

/** `ext:…:panasonic-bluray:2` (or one of its features) → 2, null when not one of ours. */
export function slotOf(gladys, externalId) {
  const prefix = gladys.externalId(`${DEVICE_TYPE}:`);
  if (typeof externalId !== 'string' || !externalId.startsWith(prefix)) {
    return null;
  }
  const slot = Number(externalId.slice(prefix.length).split(':')[0]);
  return Number.isInteger(slot) ? slot : null;
}

/** `ext:…:panasonic-bluray:1:power` → `power`. */
export function featureKeyOf(externalId) {
  return typeof externalId === 'string' ? externalId.split(':').at(-1) : '';
}

/** The name proposed at discovery (the protocol does not give the model). */
export function defaultName(slot) {
  return slot === 1 ? DEFAULT_NAME : `${DEFAULT_NAME} ${slot}`;
}

/**
 * @param {Object} gladys SDK instance.
 * @param {{ slot: number, host: string }} player
 * @param {string} language Language of the feature names.
 * @returns {Object} The Gladys device.
 */
export function buildDevice(gladys, { slot, host }, language) {
  const names = pick(NAMES, language);
  const ids = deviceIds(gladys, slot);
  const feature = (key, fields) => ({
    name: names[key],
    external_id: ids.feature(key),
    selector: ids.feature(key),
    read_only: true,
    has_feedback: false,
    keep_history: false,
    min: 0,
    max: 0,
    ...fields,
  });
  const music = (type, fields = {}) => feature(type, { category: CAT.MUSIC, type, ...fields });

  const features = [
    feature('power', {
      category: CAT.TELEVISION,
      type: TYPE.TELEVISION.BINARY,
      max: 1,
      read_only: false,
      has_feedback: true,
      keep_history: true,
    }),
    feature('mode', { category: CAT.TEXT, type: TYPE.TEXT.TEXT }),
    music(TYPE.MUSIC.PLAYBACK_STATE, {
      max: MUSIC_PLAYBACK_STATE.IDLE,
      read_only: false,
      has_feedback: true,
    }),
    music(TYPE.MUSIC.DURATION, { unit: UNIT.SECONDS, max: MAX_SECONDS }),
    music(TYPE.MUSIC.POSITION, { unit: UNIT.SECONDS, max: MAX_SECONDS }),
  ];
  for (const [key, { category, type }] of Object.entries(BUTTONS)) {
    features.push(feature(key, { category, type, max: 1, read_only: false }));
  }

  return {
    name: defaultName(slot),
    external_id: ids.device,
    selector: ids.device,
    model: DEFAULT_NAME,
    should_poll: false,
    features,
    params: [{ name: PARAM_HOST, value: host }],
  };
}

/** Whether a disc or a file is loaded (playing, paused, searching). */
export const isLoaded = (status) => Boolean(status) && LOADED_MODES.has(status.mode);

/** The music playback state of a status (null status: the player does not answer). */
export function playbackStateOf(status) {
  if (!isLoaded(status)) {
    return MUSIC_PLAYBACK_STATE.IDLE;
  }
  return status.mode === 'pause' ? MUSIC_PLAYBACK_STATE.PAUSED : MUSIC_PLAYBACK_STATE.PLAYING;
}

/**
 * The publishNowPlaying snapshot of a status. Nothing loaded (stopped,
 * standby, off): IDLE, duration and position 0.
 *
 * @param {Object|null} status The status, null when the player does not answer.
 * @returns {Object} The snapshot.
 */
export function nowPlayingOf(status) {
  if (!isLoaded(status)) {
    return { playback_state: MUSIC_PLAYBACK_STATE.IDLE, duration: 0, position: 0 };
  }
  return {
    playback_state: playbackStateOf(status),
    // 0 when unknown (UHD models, DVD): the music box then shows no bar.
    duration: Math.min(MAX_SECONDS, status.duration ?? 0),
    position: Math.min(MAX_SECONDS, status.position ?? 0),
  };
}

/** The screen text key of a status: the player mode, or `offline`. */
export const modeOf = (status) => (status ? status.mode : 'offline');

/** Whether the player is on (answers and is not in standby). */
export const isOn = (status) => Boolean(status) && status.mode !== 'off';

/** The power switch and the screen text, in the publishStates format. */
export function otherStates(gladys, slot, status, language) {
  const ids = deviceIds(gladys, slot);
  return [
    { device_feature_external_id: ids.feature('power'), state: isOn(status) ? 1 : 0 },
    {
      device_feature_external_id: ids.feature('mode'),
      text: pick(MODE_LABELS, language)[modeOf(status)],
    },
  ];
}
