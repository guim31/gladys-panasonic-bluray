// -----------------------------------------------------------------------------
// A fake Panasonic Blu-ray player, faithful to the protocol as python-panacotta
// and the openHAB panasonicbdp binding speak it: `POST /WAN/dvdr/dvdr_ctrl.cgi`
// with the User-Agent `MEI-LAN-REMOTE-CALL`, a form body
// `cCMD_<COMMAND>.x=100&cCMD_<COMMAND>.y=100`, answers in CRLF lines whose
// first one starts with `00` on success. The sample lines are the ones those
// projects document (cCMD_REVIEW, cCMD_PST, cCMD_GET_STATUS).
//
// Variants: `uhd` (DP-UB...: no cCMD_GET_STATUS, keys only with a player key),
// `legacy` (an early BD model without cCMD_REVIEW nor discrete power keys).
// Used by the tests through `network()`, and by tools/fake-panasonic-server.js
// as a real HTTP server (Docker check).
// -----------------------------------------------------------------------------

import { createHash, randomBytes } from 'node:crypto';

const OK = '00, "", 1';
const REFUSED = '52, "", 1\r\n';

/** Player mode → cCMD_REVIEW code. */
const CODES = {
  stop: '00',
  open: '01',
  reverse: '02',
  forward: '05',
  slow_forward: '06',
  off: '07',
  play: '08',
  pause: '09',
  slow_reverse: '86',
};

const LOADED = new Set(['play', 'pause', 'forward', 'reverse', 'slow_forward', 'slow_reverse']);

export class FakePanasonic {
  constructor({
    host = '192.0.2.20',
    variant = 'bd',
    mode = 'stop',
    quickStart = true,
    playerKey = null,
  } = {}) {
    this.host = host;
    this.variant = variant;
    this.mode = mode;
    this.quickStart = quickStart;
    this.playerKey = playerKey;
    this.online = true;
    this.position = 0;
    this.duration = 0;
    this.requests = [];
    this.keys = [];
    this.nonces = new Set();
  }

  /** Puts a disc in playback, like the remote would. */
  play({ position = 754, duration = 5999, mode = 'play' } = {}) {
    this.mode = mode;
    this.position = position;
    this.duration = duration;
    return this;
  }

  /** Whether the player answers on the network at all. */
  get answers() {
    return this.online && (this.mode !== 'off' || this.quickStart);
  }

  ok(line) {
    return `${OK}\r\n${line}\r\n`;
  }

  /** Presses a key; returns false when the player refuses it. */
  press(key) {
    if (this.mode === 'off' && !['POWER', 'POWERON'].includes(key)) {
      return false;
    }
    const loaded = LOADED.has(this.mode);
    switch (key) {
      case 'POWERON':
      case 'POWEROFF':
        if (this.variant === 'legacy') return false;
        this.mode = key === 'POWERON' ? (this.mode === 'off' ? 'stop' : this.mode) : 'off';
        break;
      case 'POWER':
        this.mode = this.mode === 'off' ? 'stop' : 'off';
        break;
      case 'PLAYBACK':
        if (this.mode === 'stop' || this.mode === 'open') {
          this.play({ position: 0 });
        } else if (loaded) {
          this.mode = 'play';
        }
        break;
      case 'PAUSE':
        if (loaded) this.mode = 'pause';
        break;
      case 'STOP':
        this.mode = 'stop';
        break;
      case 'OP_CL':
        this.mode = this.mode === 'open' ? 'stop' : 'open';
        break;
      case 'CUE':
        if (loaded) this.mode = 'forward';
        break;
      case 'REV':
        if (loaded) this.mode = 'reverse';
        break;
      default:
        break;
    }
    if (!LOADED.has(this.mode)) {
      this.position = 0;
      this.duration = 0;
    }
    return true;
  }

  authorized(form) {
    if (this.variant !== 'uhd' || !this.playerKey) {
      return this.variant !== 'uhd';
    }
    const nonce = [...this.nonces].find(
      (candidate) =>
        createHash('sha256')
          .update(this.playerKey + candidate)
          .digest('hex')
          .toUpperCase() === form.get('cAUTH_VALUE'),
    );
    if (!nonce) return false;
    this.nonces.delete(nonce);
    return true;
  }

  nonce() {
    const nonce = randomBytes(16).toString('hex').toUpperCase();
    this.nonces.add(nonce);
    return nonce;
  }

  /**
   * Handles a request; returns `{ status, body }`.
   *
   * @param {string} path The path.
   * @param {string} body The form body.
   * @param {string} userAgent The User-Agent header.
   */
  handle(path, body, userAgent) {
    const form = new URLSearchParams(body);
    this.requests.push({ path, body });
    if (path === '/cgi-bin/get_nonce.cgi' && this.variant === 'uhd') {
      return { status: 200, body: `${this.nonce()}\r\n` };
    }
    if (path !== '/WAN/dvdr/dvdr_ctrl.cgi') {
      return { status: 404, body: 'Not Found' };
    }
    // The player ignores any other client.
    if (userAgent !== 'MEI-LAN-REMOTE-CALL') {
      return { status: 200, body: REFUSED };
    }
    const command = [...form.keys()].find((name) => /^cCMD_.+\.x$/.test(name))?.slice(5, -2);
    const loaded = LOADED.has(this.mode);
    switch (command) {
      case 'REVIEW':
        if (this.variant === 'legacy') return { status: 200, body: REFUSED };
        return {
          status: 200,
          body: this.ok(
            `F,,,${CODES[this.mode]},00,,8,,,,1,000:00,,05:10,F,FF:FF,0000,0000,0000,0000`,
          ),
        };
      case 'PST': {
        const state = this.mode === 'pause' ? 2 : loaded ? 1 : 0;
        return {
          status: 200,
          body: this.ok(`${state},${loaded ? this.position : 0},0,00000000`),
        };
      }
      case 'GET_STATUS': {
        if (this.variant === 'uhd') return { status: 404, body: 'Not Found' };
        const first = this.mode === 'off' ? 0 : loaded ? 1 : 2;
        return {
          status: 200,
          body: this.ok(
            `${first},0,0,${loaded ? this.position : 0},${loaded ? this.duration : 0},61440,500,1,16,00000000`,
          ),
        };
      }
      default: {
        if (!command?.startsWith('RC_')) return { status: 200, body: REFUSED };
        const key = command.slice(3);
        if (!this.authorized(form)) return { status: 200, body: REFUSED };
        this.keys.push(key);
        return { status: 200, body: this.press(key) ? `${OK}\r\n` : REFUSED };
      }
    }
  }
}

/**
 * A fetch serving the given players; any other host, a player set offline or
 * a player in standby without Quick Start fails like an unreachable address.
 */
export function network(...players) {
  return async (url, options = {}) => {
    const parsed = new URL(url);
    const player = players.find((candidate) => candidate.host === parsed.host);
    if (!player || !player.answers) {
      throw new TypeError('fetch failed');
    }
    const { status, body } = player.handle(
      parsed.pathname,
      String(options.body ?? ''),
      options.headers?.['User-Agent'],
    );
    return new Response(body, { status, headers: { 'content-type': 'text/plain' } });
  };
}

/** Waits until `check()` is true. */
export async function until(check, timeout = 2000, what = 'the condition') {
  const start = Date.now();
  while (!(await check())) {
    if (Date.now() - start > timeout) {
      throw new Error(`Timed out waiting for ${what}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}
