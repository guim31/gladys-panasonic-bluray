// -----------------------------------------------------------------------------
// Dashboard widget `remote` (manifest `widgets`, Gladys 5.1+): what the player
// does, its position, and up to four buttons — play/pause, stop, open/close
// the tray, power.
//
// Budget (8 components, 2 texts and 4 buttons at most): heading, caption,
// status list and the buttons. The tray and power buttons can be hidden.
// -----------------------------------------------------------------------------

import { MUSIC_PLAYBACK_STATE, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { deviceIds, isLoaded, isOn, modeOf, playbackStateOf } from './devices.js';
import { WIDGET_KEY } from './hub.js';
import { ActionFailure, DONE, ERRORS, MODE_LABELS, fill, pick } from './texts.js';

export { WIDGET_KEY };

/** The core drops the buttons of a widget beyond four. */
const MAX_BUTTONS = 4;

export const WIDGET_ACTIONS = ['play_pause', 'stop', 'open_close', 'power'];

export const TEXT = {
  pick: {
    en: 'Choose a Panasonic player in the widget settings.',
    fr: 'Choisissez un lecteur Panasonic dans les réglages du widget.',
    de: 'Wähle einen Panasonic-Player in den Widget-Einstellungen.',
    es: 'Elija un reproductor Panasonic en los ajustes del widget.',
  },
  unknown: ERRORS.unknown_device,
  status: { en: 'Status', fr: 'État', de: 'Status', es: 'Estado' },
  position: { en: 'Position', fr: 'Position', de: 'Position', es: 'Posición' },
  play: { en: 'Play', fr: 'Lire', de: 'Abspielen', es: 'Reproducir' },
  pause: { en: 'Pause', fr: 'Pause', de: 'Pause', es: 'Pausa' },
  stop: { en: 'Stop', fr: 'Stop', de: 'Stopp', es: 'Detener' },
  open_close: { en: 'Eject', fr: 'Éjecter', de: 'Auswerfen', es: 'Expulsar' },
  power_on: { en: 'Turn on', fr: 'Allumer', de: 'Einschalten', es: 'Encender' },
  power_off: { en: 'Standby', fr: 'Veille', de: 'Standby', es: 'En espera' },
};

const MODE_COLORS = {
  offline: WIDGET_COLORS.NEUTRAL,
  off: WIDGET_COLORS.NEUTRAL,
  stop: WIDGET_COLORS.PRIMARY,
  open: WIDGET_COLORS.WARNING,
  unknown: WIDGET_COLORS.PRIMARY,
  play: WIDGET_COLORS.SUCCESS,
  pause: WIDGET_COLORS.SUCCESS,
  forward: WIDGET_COLORS.SUCCESS,
  reverse: WIDGET_COLORS.SUCCESS,
  slow_forward: WIDGET_COLORS.SUCCESS,
  slow_reverse: WIDGET_COLORS.SUCCESS,
};

const textOnly = (text) => ({
  ttl_seconds: 300,
  components: [{ type: 'text', variant: 'body', text }],
});

/** 5025 → "1:23:45", 225 → "3:45". */
export function formatPosition(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return '';
  }
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

function button(lang, key, icon, label = key) {
  return { type: 'button', label: pick(TEXT[label], lang), icon, action: { key } };
}

const isTrue = (value) => value === true || value === 'true';

function playerOfSettings(hub, settings) {
  return [...hub.players.values()].find(
    (player) => deviceIds(hub.gladys, player.slot).device === settings.device,
  );
}

/**
 * @param {Object} hub The hub.
 * @param {{ settings?: Object, language?: string }} request The widget request.
 * @returns {Object} The widget content.
 */
export function buildContent(hub, { settings = {}, language = 'en' } = {}) {
  const lang = MODE_LABELS[language] ? language : 'en';
  if (typeof settings.device !== 'string' || settings.device === '') {
    return textOnly(pick(TEXT.pick, lang));
  }
  const player = playerOfSettings(hub, settings);
  if (!player) {
    return textOnly(pick(TEXT.unknown, lang));
  }
  const { status } = player;
  const mode = modeOf(status);
  const modeLabel = pick(MODE_LABELS, lang)[mode];
  const loaded = isLoaded(status);

  const components = [
    { type: 'text', variant: 'heading', text: hub.nameOf(player).slice(0, 80) },
    { type: 'text', variant: 'caption', text: `${player.host}`.slice(0, 80) },
  ];

  const items = [
    { label: pick(TEXT.status, lang), value: modeLabel.slice(0, 40), color: MODE_COLORS[mode] },
  ];
  if (loaded && status.position !== null) {
    items.push({
      label: pick(TEXT.position, lang),
      value: status.duration
        ? `${formatPosition(status.position)} / ${formatPosition(status.duration)}`
        : formatPosition(status.position),
      icon: 'clock',
    });
  }
  components.push({ type: 'status', items });

  const buttons = [];
  if (loaded) {
    buttons.push(
      playbackStateOf(status) === MUSIC_PLAYBACK_STATE.PLAYING
        ? button(lang, 'play_pause', 'pause', 'pause')
        : button(lang, 'play_pause', 'play', 'play'),
      button(lang, 'stop', 'square'),
    );
  }
  if (isOn(status) && !isTrue(settings.hide_eject)) {
    buttons.push(button(lang, 'open_close', 'disc'));
  }
  if (!isTrue(settings.hide_power)) {
    buttons.push(button(lang, 'power', 'power', isOn(status) ? 'power_off' : 'power_on'));
  }
  components.push(...buttons.slice(0, MAX_BUTTONS));

  // The position moves: re-read every 15 s while something plays.
  return { ttl_seconds: loaded ? 15 : 120, components };
}

export const WIDGETS = {
  [WIDGET_KEY]: {
    get(hub, request) {
      return buildContent(hub, request ?? {});
    },

    /** A widget action receives no language: the toast carries all four. */
    async action(hub, actionKey, { settings = {} } = {}) {
      const player = hub.playerOf(settings.device);
      if (!WIDGET_ACTIONS.includes(actionKey)) {
        throw new ActionFailure(ERRORS.unknown_key);
      }
      hub.logAction(player, `widget ${actionKey}`);
      return hub.exclusive(player, async () => {
        switch (actionKey) {
          case 'play_pause': {
            const playing = playbackStateOf(player.status) === MUSIC_PLAYBACK_STATE.PLAYING;
            await hub.command(player, playing ? 'pause' : 'play');
            break;
          }
          case 'stop':
            await hub.command(player, 'stop');
            break;
          case 'open_close':
            await hub.pressKey(player, 'open_close');
            break;
          default: {
            // The button shows what the cached state offers; the player may
            // already be there (another remote): say so rather than "sent".
            const sent = await hub.power(player, !isOn(player.status));
            if (!sent) {
              return fill(DONE.already, { name: hub.nameOf(player) });
            }
          }
        }
        return fill(DONE.done, { name: hub.nameOf(player) });
      });
    },
  },
};
