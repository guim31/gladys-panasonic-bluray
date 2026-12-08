// -----------------------------------------------------------------------------
// HTTP client of the network remote of the Panasonic Blu-ray players: the
// protocol of the "Panasonic Blu-ray Remote" apps, undocumented by Panasonic
// and described by its open-source implementations (python-panacotta, used by
// Home Assistant; the panasonicbdp binding of openHAB).
//
// Every request is a `POST /WAN/dvdr/dvdr_ctrl.cgi` on port 80, with the
// User-Agent `MEI-LAN-REMOTE-CALL` (any other one is ignored) and a form body
// `cCMD_<COMMAND>.x=100&cCMD_<COMMAND>.y=100` (the coordinates of a click on
// the button of the app). The answer is text lines separated by CRLF: the
// first one starts with `00` on success, the second holds comma-separated
// values.
//
//   cCMD_REVIEW      player mode, field 3: 00 stop, 01 tray open, 02 reverse,
//                    05 forward, 06 slow forward, 07 off (standby), 08 play,
//                    09 pause, 86 slow reverse
//   cCMD_PST         field 0: 0 stopped, 1 playing, 2 paused; field 1:
//                    elapsed seconds (negative without a disc)
//   cCMD_GET_STATUS  field 0: 0 standby; field 4: total seconds of the title.
//                    BD models only: the UHD models answer 404
//   cCMD_RC_<KEY>    a remote control key (POWERON, PLAYBACK, PAUSE...)
//
// The UHD models (DP-UB...) refuse the keys unless they come with a player key
// (cAUTH_FORM, cAUTH_VALUE: SHA-256 of the key and of a nonce read from
// /cgi-bin/get_nonce.cgi), as the openHAB binding does.
// -----------------------------------------------------------------------------

import { createHash } from 'node:crypto';

export const USER_AGENT = 'MEI-LAN-REMOTE-CALL';
export const CONTROL_PATH = '/WAN/dvdr/dvdr_ctrl.cgi';
export const NONCE_PATH = '/cgi-bin/get_nonce.cgi';

/** Player modes of cCMD_REVIEW (field 3). */
export const MODES = {
  '00': 'stop',
  '01': 'open',
  '02': 'reverse',
  '05': 'forward',
  '06': 'slow_forward',
  '07': 'off',
  '08': 'play',
  '09': 'pause',
  86: 'slow_reverse',
};

/** Every mode the integration can report, `unknown` for a code it does not know. */
export const PLAYER_MODES = [...new Set(Object.values(MODES)), 'unknown'];

/** Modes in which a disc or a file is loaded and playing (or paused). */
export const LOADED_MODES = new Set([
  'play',
  'pause',
  'forward',
  'reverse',
  'slow_forward',
  'slow_reverse',
]);

/** Remote control keys, by the integration's own key name. */
export const KEYS = {
  power_on: 'POWERON',
  power_off: 'POWEROFF',
  power: 'POWER',
  open_close: 'OP_CL',
  play: 'PLAYBACK',
  pause: 'PAUSE',
  stop: 'STOP',
  previous: 'SKIPREV',
  next: 'SKIPFWD',
  rewind: 'REV',
  forward: 'CUE',
  up: 'UP',
  down: 'DOWN',
  left: 'LEFT',
  right: 'RIGHT',
  enter: 'SELECT',
  return: 'RETURN',
  exit: 'EXIT',
  home: 'MLTNAVI',
  top_menu: 'TITLE',
  pop_up_menu: 'PUPMENU',
  option: 'MENU',
  info: 'DSPSEL',
  audio: 'AUDIOSEL',
  subtitle: 'TITLEONOFF',
  setup: 'SETUP',
  red: 'RED',
  green: 'GREEN',
  yellow: 'YELLOW',
  blue: 'BLUE',
  netflix: 'NETFLIX',
};

/**
 * Why a request failed: `unreachable` (no answer), `http` (an HTTP error:
 * `status` holds it; 404 for every request is a player on another subnet),
 * `refused` (the player answered an error code: `answer` holds it), `invalid`
 * (an answer the client does not understand), `nonce` (no nonce for the
 * player key).
 */
export class PanasonicError extends Error {
  constructor(code, message, details = {}) {
    super(message);
    this.name = 'PanasonicError';
    this.code = code;
    Object.assign(this, details);
  }
}

/**
 * Accepts `192.0.2.10`, `192.0.2.10:8080`, `bluray.lan`, `[2001:db8::1]`.
 *
 * @param {string} host The address typed by the user, scheme and path removed.
 * @returns {boolean} Whether it can be used in a URL.
 */
export function isValidHost(host) {
  if (typeof host !== 'string' || host === '' || host.length > 253) {
    return false;
  }
  try {
    const url = new URL(`http://${host}/`);
    return url.username === '' && url.pathname === '/' && url.search === '' && url.hash === '';
  } catch {
    return false;
  }
}

/** A player key: 32 hexadecimal characters (upper case kept as typed). */
export const isPlayerKey = (key) => typeof key === 'string' && /^[0-9a-f]{32}$/i.test(key);

/**
 * The authentication fields of a command, from the player key and a nonce
 * (the computation of the openHAB binding).
 */
export function authFields(playerKey, nonce) {
  return {
    cAUTH_FORM: playerKey.slice(0, playerKey.includes('2') ? 2 : 3),
    cAUTH_VALUE: createHash('sha256')
      .update(playerKey + nonce, 'utf8')
      .digest('hex')
      .toUpperCase(),
  };
}

/** The form body of a command: `cCMD_PST.x=100&cCMD_PST.y=100` (dots kept). */
export function commandBody(command, extra = {}) {
  const fields = { [`${command}.x`]: '100', [`${command}.y`]: '100', ...extra };
  return Object.entries(fields)
    .map(([name, value]) => `${name}=${encodeURIComponent(value)}`)
    .join('&');
}

/**
 * Parses an answer: the first line's first field is `00` on success.
 *
 * @param {string} text The body.
 * @returns {string[]} The fields of the second line.
 */
export function parseAnswer(text) {
  const lines = String(text).split(/\r?\n/);
  const code = lines[0].split(',')[0].trim();
  if (code !== '00') {
    throw new PanasonicError('refused', `Refused (${code.slice(0, 8) || 'empty'})`, {
      answer: code.slice(0, 8),
    });
  }
  return (lines[1] ?? '').split(',').map((field) => field.trim());
}

/** Refusals in a row before a command is taken as unsupported by the model. */
export const REFUSALS_TO_LOCK = 3;

const toInt = (value) => (/^-?\d+$/.test(value ?? '') ? Number(value) : null);

export class PanasonicClient {
  /**
   * @param {Object} options
   * @param {string} options.host Address, with its port when not 80.
   * @param {string} [options.playerKey] Player key of a UHD model.
   * @param {Function} [options.fetch] fetch implementation (tests).
   * @param {number} [options.timeout] Timeout of one request, in ms.
   */
  constructor({ host, playerKey = null, fetch = globalThis.fetch, timeout = 4000 }) {
    this.host = host;
    this.playerKey = isPlayerKey(playerKey) ? playerKey : null;
    this.fetch = fetch;
    this.timeout = timeout;
    // What the model supports, learned from its answers: null until known.
    // "Unsupported" is only locked in after REFUSALS_TO_LOCK refusals in a row
    // while the player answers otherwise: one transient error at start-up
    // must not cost a model its status modes or its duration for good.
    this.supportsReview = null;
    this.supportsGetStatus = null;
    this.reviewRefusals = 0;
    this.getStatusRefusals = 0;
  }

  async post(path, body) {
    let response;
    try {
      response = await this.fetch(`http://${this.host}${path}`, {
        method: 'POST',
        headers: {
          'User-Agent': USER_AGENT,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body,
        signal: AbortSignal.timeout(this.timeout),
      });
    } catch (err) {
      throw new PanasonicError('unreachable', `No answer: ${err.cause?.code ?? err.name}`);
    }
    const text = await response.text().catch(() => '');
    if (!response.ok) {
      throw new PanasonicError('http', `HTTP ${response.status}`, { status: response.status });
    }
    return text;
  }

  /** Sends a cCMD_ command and returns the fields of its answer. */
  async command(command, extra) {
    return parseAnswer(await this.post(CONTROL_PATH, commandBody(command, extra)));
  }

  /**
   * Whether an error means "this model does not know the command" rather than
   * "the player is gone": an error code, or a 404 on a command (the UHD models
   * answer cCMD_GET_STATUS with a 404).
   */
  static isUnsupported(err) {
    return (
      err instanceof PanasonicError &&
      (err.code === 'refused' || (err.code === 'http' && err.status === 404))
    );
  }

  /**
   * Reads the player.
   *
   * @returns {Promise<{ mode: string, position: number|null, duration: number|null }>}
   */
  async status() {
    let mode = null;
    if (this.supportsReview !== false) {
      try {
        const fields = await this.command('cCMD_REVIEW');
        mode = MODES[fields[3]] ?? 'unknown';
        this.supportsReview = true;
        this.reviewRefusals = 0;
      } catch (err) {
        // A model without cCMD_REVIEW: the older PST + GET_STATUS reading.
        if (!PanasonicClient.isUnsupported(err)) {
          throw err;
        }
        this.reviewRefusals += 1;
      }
    }

    let pst = null;
    if (mode === null || mode === 'unknown') {
      // Also for a REVIEW code nobody documented: PST still tells a playback.
      pst = await this.command('cCMD_PST');
      if (mode === null && this.reviewRefusals >= REFUSALS_TO_LOCK) {
        // The player answers, but never to REVIEW (a player on another subnet
        // answers 404 to everything, PST included, and never gets here).
        this.supportsReview = false;
      }
      if (pst[0] === '1') {
        mode = 'play';
      } else if (pst[0] === '2') {
        mode = 'pause';
      } else if (mode === null) {
        // PST says "stopped" in standby too: GET_STATUS tells them apart.
        const status = await this.getStatus();
        mode = status && status[0] === '0' ? 'off' : 'stop';
      }
    }

    const result = { mode, position: null, duration: null };
    if (LOADED_MODES.has(mode)) {
      // Position and duration are extras: a failure leaves them unknown.
      pst ??= await this.command('cCMD_PST').catch(() => null);
      const position = toInt(pst?.[1]);
      result.position = position !== null && position >= 0 ? position : null;
      const duration = toInt((await this.getStatus().catch(() => null))?.[4]);
      result.duration = duration !== null && duration > 0 ? duration : null;
    }
    return result;
  }

  /** cCMD_GET_STATUS, null on a model that does not have it (UHD). */
  async getStatus() {
    if (this.supportsGetStatus === false) {
      return null;
    }
    try {
      const fields = await this.command('cCMD_GET_STATUS');
      this.supportsGetStatus = true;
      this.getStatusRefusals = 0;
      return fields;
    } catch (err) {
      if (PanasonicClient.isUnsupported(err)) {
        this.getStatusRefusals += 1;
        if (this.getStatusRefusals >= REFUSALS_TO_LOCK) {
          this.supportsGetStatus = false;
        }
        return null;
      }
      throw err;
    }
  }

  /**
   * Presses a remote control key.
   *
   * @param {string} key A value of KEYS (`PLAYBACK`...).
   */
  async sendKey(key) {
    let extra = {};
    if (this.playerKey) {
      // A 404 here is a model without player key (a BD): not a subnet issue.
      const nonce = (
        await this.post(NONCE_PATH, 'SID=1234ABCD').catch((err) => {
          throw err.code === 'http' ? new PanasonicError('nonce', err.message) : err;
        })
      ).trim();
      if (!/^[0-9A-Za-z]{32}$/.test(nonce)) {
        throw new PanasonicError('nonce', 'No valid nonce for the player key');
      }
      extra = authFields(this.playerKey, nonce);
    }
    await this.command(`cCMD_RC_${key}`, extra);
  }
}
