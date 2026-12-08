// -----------------------------------------------------------------------------
// Integration configuration (manifest `config_schema`): up to three players,
// an address and an optional player key (UHD models) each, the reading
// interval and the language of the texts the container produces.
// -----------------------------------------------------------------------------

import { isPlayerKey, isValidHost } from './panasonic/client.js';

export const LANGUAGES = ['en', 'fr', 'de', 'es'];

/** Number of player slots (`host_1` … `host_3`). Slots are the device ids: forever. */
export const SLOTS = [1, 2, 3];

/** Bounds of the reading interval, in seconds. */
export const POLL_SECONDS = { min: 2, max: 60 };

// Defaults: they MUST match the `default` values of the manifest
// (test/manifest.test.js checks it). The player keys are secrets: no default.
export const DEFAULT_CONFIG = {
  host_1: '',
  host_2: '',
  host_3: '',
  poll_seconds: 5,
  language: 'fr',
};

/**
 * Cleans an address typed by the user: `http://192.0.2.10:80/` → `192.0.2.10`.
 *
 * @param {unknown} raw The field value.
 * @returns {{ host: string|null, invalid: boolean }} The host (null when empty).
 */
export function parseHost(raw) {
  const text = String(raw ?? '').trim();
  if (text === '') {
    return { host: null, invalid: false };
  }
  const host = text
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
    .replace(/:80$/, '')
    .toLowerCase();
  return isValidHost(host) ? { host, invalid: false } : { host: null, invalid: true };
}

/** A player key as typed (spaces removed), null when empty, `false` when not one. */
export function parsePlayerKey(raw) {
  const key = String(raw ?? '').replace(/\s+/g, '');
  if (key === '') {
    return null;
  }
  return isPlayerKey(key) ? key : false;
}

/** The reading interval in seconds, an integer within POLL_SECONDS. */
export function parsePollSeconds(raw) {
  const value = Number(String(raw ?? '').replace(',', '.'));
  if (!Number.isFinite(value)) {
    return DEFAULT_CONFIG.poll_seconds;
  }
  return Math.min(POLL_SECONDS.max, Math.max(POLL_SECONDS.min, Math.round(value)));
}

/**
 * @param {Record<string, unknown>} [raw] The config returned by the SDK.
 * @returns {{
 *   players: Array<{ slot: number, host: string, playerKey: string|null }>,
 *   invalid: number[], invalidKeys: number[], pollSeconds: number, language: string
 * }}
 */
export function normalizeConfig(raw = {}) {
  const players = [];
  const invalid = [];
  const invalidKeys = [];
  for (const slot of SLOTS) {
    const { host, invalid: bad } = parseHost(raw?.[`host_${slot}`]);
    if (bad) {
      invalid.push(slot);
      continue;
    }
    if (!host || players.some((player) => player.host === host)) {
      // The same player typed twice would be two devices: the first slot wins.
      continue;
    }
    const playerKey = parsePlayerKey(raw?.[`player_key_${slot}`]);
    if (playerKey === false) {
      invalidKeys.push(slot);
    }
    players.push({ slot, host, playerKey: playerKey || null });
  }
  const language = LANGUAGES.includes(raw?.language) ? raw.language : DEFAULT_CONFIG.language;
  return {
    players,
    invalid,
    invalidKeys,
    pollSeconds: parsePollSeconds(raw?.poll_seconds),
    language,
  };
}
