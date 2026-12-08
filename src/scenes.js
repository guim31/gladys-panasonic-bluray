// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`, Gladys 5.1+) and the manifest
// action of the Configuration screen (`actions`).
//
// The triggers (`playback_started`, `playback_stopped`) are fired by the hub
// from the status it reads, whatever started the playback.
// -----------------------------------------------------------------------------

import { KEYS } from './panasonic/client.js';
import { ActionFailure, DONE, ERRORS, MODE_LABELS, fill } from './texts.js';

/** Keys of the `send_key` scene action: the remote keys, minus the power toggle. */
export const SCENE_KEYS = Object.keys(KEYS).filter((key) => key !== 'power');

export const SCENE_ACTIONS = {
  async send_key(hub, fields) {
    const player = hub.playerOf(fields.device);
    if (!SCENE_KEYS.includes(fields.key)) {
      throw new ActionFailure(ERRORS.unknown_key);
    }
    hub.logAction(player, `scene send_key ${fields.key}`);
    await hub.exclusive(player, () => hub.pressKey(player, fields.key));
  },
};

/** Manifest actions (the buttons of the Configuration screen). */
export const ACTIONS = {
  async test_connection(hub) {
    const players = [...hub.players.values()];
    if (players.length === 0) {
      throw new ActionFailure(ERRORS.no_player);
    }
    const answered = [];
    const failed = [];
    for (const player of players) {
      const label = `${hub.nameOf(player)} (${player.host})`;
      await hub.exclusive(player, async () => {
        try {
          const status = await player.client.status();
          answered.push(`${label} — ${MODE_LABELS[hub.language][status.mode]}`);
          await hub.apply(player, status);
        } catch (err) {
          const why = err?.code === 'http' ? ` — HTTP ${err.status}` : '';
          failed.push(`${label}${why}`);
          await hub.apply(player, null);
        }
      });
    }
    if (answered.length === 0) {
      throw new ActionFailure(fill(ERRORS.none_answered, { details: failed.join(', ') }));
    }
    return failed.length === 0
      ? fill(DONE.tested, { details: answered.join(', ') })
      : fill(DONE.some_failed, { details: answered.join(', '), failed: failed.join(', ') });
  },
};
