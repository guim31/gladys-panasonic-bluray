// -----------------------------------------------------------------------------
// Texts the container produces, in the four languages of the Gladys interface
// (German says "du", Spanish "usted"). The feature names are fixed when the
// user adds the device: the `language` setting chooses them.
// -----------------------------------------------------------------------------

/** An error whose message Gladys shows in red, in the user's language. */
export class ActionFailure extends Error {
  constructor(text) {
    super(text.en);
    this.name = 'ActionFailure';
    this.message = text;
  }
}

export const pick = (table, language) => table[language] ?? table.en;

/** Feature names, by feature key. */
export const NAMES = {
  en: {
    power: 'Power',
    mode: 'Status',
    playback_state: 'Playback',
    duration: 'Duration',
    position: 'Position',
    play: 'Play',
    pause: 'Pause',
    stop: 'Stop',
    previous: 'Previous',
    next: 'Next',
    rewind: 'Rewind',
    forward: 'Fast forward',
    up: 'Up',
    down: 'Down',
    left: 'Left',
    right: 'Right',
    enter: 'OK',
    return: 'Back',
    menu: 'Top menu',
    tools: 'Pop-up menu',
    info: 'Status display',
    exit: 'Exit',
  },
  fr: {
    power: 'Marche',
    mode: 'État',
    playback_state: 'Lecture',
    duration: 'Durée',
    position: 'Position',
    play: 'Lire',
    pause: 'Pause',
    stop: 'Stop',
    previous: 'Précédent',
    next: 'Suivant',
    rewind: 'Retour rapide',
    forward: 'Avance rapide',
    up: 'Haut',
    down: 'Bas',
    left: 'Gauche',
    right: 'Droite',
    enter: 'OK',
    return: 'Retour',
    menu: 'Menu principal',
    tools: 'Menu contextuel',
    info: 'Affichage état',
    exit: 'Quitter',
  },
  de: {
    power: 'Ein/Aus',
    mode: 'Status',
    playback_state: 'Wiedergabe',
    duration: 'Dauer',
    position: 'Position',
    play: 'Abspielen',
    pause: 'Pause',
    stop: 'Stopp',
    previous: 'Zurück',
    next: 'Weiter',
    rewind: 'Rücklauf',
    forward: 'Vorlauf',
    up: 'Hoch',
    down: 'Runter',
    left: 'Links',
    right: 'Rechts',
    enter: 'OK',
    return: 'Zurück-Taste',
    menu: 'Hauptmenü',
    tools: 'Kontextmenü',
    info: 'Statusanzeige',
    exit: 'Beenden',
  },
  es: {
    power: 'Encendido',
    mode: 'Estado',
    playback_state: 'Reproducción',
    duration: 'Duración',
    position: 'Posición',
    play: 'Reproducir',
    pause: 'Pausa',
    stop: 'Detener',
    previous: 'Anterior',
    next: 'Siguiente',
    rewind: 'Retroceso rápido',
    forward: 'Avance rápido',
    up: 'Arriba',
    down: 'Abajo',
    left: 'Izquierda',
    right: 'Derecha',
    enter: 'OK',
    return: 'Volver',
    menu: 'Menú principal',
    tools: 'Menú contextual',
    info: 'Mostrar estado',
    exit: 'Salir',
  },
};

/**
 * The `mode` text: the player mode (`cCMD_REVIEW`), `off` for a standby that
 * still answers (Quick Start on), `offline` for a player that does not answer.
 */
export const MODE_LABELS = {
  en: {
    stop: 'Stopped',
    open: 'Tray open',
    play: 'Playing',
    pause: 'Paused',
    forward: 'Fast forward',
    reverse: 'Rewind',
    slow_forward: 'Slow motion',
    slow_reverse: 'Slow rewind',
    off: 'Standby',
    unknown: 'On',
    offline: 'Off (not answering)',
  },
  fr: {
    stop: 'Arrêt',
    open: 'Tiroir ouvert',
    play: 'Lecture',
    pause: 'Pause',
    forward: 'Avance rapide',
    reverse: 'Retour rapide',
    slow_forward: 'Ralenti',
    slow_reverse: 'Ralenti arrière',
    off: 'Veille',
    unknown: 'Allumé',
    offline: 'Éteint (ne répond pas)',
  },
  de: {
    stop: 'Gestoppt',
    open: 'Lade offen',
    play: 'Wiedergabe',
    pause: 'Pause',
    forward: 'Vorlauf',
    reverse: 'Rücklauf',
    slow_forward: 'Zeitlupe',
    slow_reverse: 'Zeitlupe rückwärts',
    off: 'Standby',
    unknown: 'Eingeschaltet',
    offline: 'Aus (antwortet nicht)',
  },
  es: {
    stop: 'Detenido',
    open: 'Bandeja abierta',
    play: 'Reproduciendo',
    pause: 'En pausa',
    forward: 'Avance rápido',
    reverse: 'Retroceso rápido',
    slow_forward: 'Cámara lenta',
    slow_reverse: 'Cámara lenta atrás',
    off: 'En espera',
    unknown: 'Encendido',
    offline: 'Apagado (no responde)',
  },
};

/** Error messages (shown in red), by code. `{name}`: the player. */
export const ERRORS = {
  unknown_device: {
    en: 'This Panasonic player is not configured in the integration anymore.',
    fr: "Ce lecteur Panasonic n'est plus configuré dans l'intégration.",
    de: 'Dieser Panasonic-Player ist in der Integration nicht mehr eingerichtet.',
    es: 'Este reproductor Panasonic ya no está configurado en la integración.',
  },
  unreachable: {
    en: '{name} does not answer: check its address, and Quick Start for a player in standby.',
    fr: '{name} ne répond pas : vérifiez son adresse, et le Démarrage rapide pour un lecteur en veille.',
    de: '{name} antwortet nicht: prüfe seine Adresse und den Schnellstart für einen Player im Standby.',
    es: '{name} no responde: compruebe su dirección y el Inicio rápido para un reproductor en espera.',
  },
  forbidden: {
    en: '{name} refuses the requests (HTTP {status}): it only answers devices on its own subnet.',
    fr: '{name} refuse les requêtes (HTTP {status}) : il ne répond qu’aux appareils de son sous-réseau.',
    de: '{name} lehnt die Anfragen ab (HTTP {status}): er antwortet nur Geräten in seinem Subnetz.',
    es: '{name} rechaza las solicitudes (HTTP {status}): solo responde a equipos de su subred.',
  },
  refused: {
    en: '{name} refused the command: not available now, or a UHD model without player key.',
    fr: '{name} a refusé la commande : indisponible pour l’instant, ou modèle UHD sans clé du lecteur.',
    de: '{name} hat den Befehl abgelehnt: gerade nicht möglich oder UHD-Modell ohne Player-Schlüssel.',
    es: '{name} rechazó el comando: no disponible ahora, o modelo UHD sin clave del reproductor.',
  },
  nonce: {
    en: '{name} gave no authentication code: check its player key and its firmware.',
    fr: '{name} n’a pas donné de code d’authentification : vérifiez sa clé du lecteur et son firmware.',
    de: '{name} hat keinen Authentifizierungscode geliefert: prüfe Player-Schlüssel und Firmware.',
    es: '{name} no dio ningún código de autenticación: compruebe su clave del reproductor y su firmware.',
  },
  nothing_playing: {
    en: 'Nothing is playing on {name}.',
    fr: "Rien n'est en lecture sur {name}.",
    de: 'Auf {name} läuft gerade nichts.',
    es: 'No se reproduce nada en {name}.',
  },
  no_player: {
    en: 'No Panasonic player is configured: type its address in the configuration.',
    fr: 'Aucun lecteur Panasonic configuré : saisissez son adresse dans la configuration.',
    de: 'Kein Panasonic-Player eingerichtet: gib seine Adresse in der Konfiguration ein.',
    es: 'No hay ningún reproductor Panasonic configurado: introduzca su dirección en la configuración.',
  },
  unknown_key: {
    en: 'Unknown remote control key.',
    fr: 'Touche de télécommande inconnue.',
    de: 'Unbekannte Fernbedienungstaste.',
    es: 'Tecla del mando a distancia desconocida.',
  },
  none_answered: {
    en: 'No Panasonic player answered: {details}.',
    fr: 'Aucun lecteur Panasonic n’a répondu : {details}.',
    de: 'Kein Panasonic-Player hat geantwortet: {details}.',
    es: 'Ningún reproductor Panasonic respondió: {details}.',
  },
};

/** Success messages (shown in green). */
export const DONE = {
  tested: {
    en: 'Answered: {details}.',
    fr: 'Ont répondu : {details}.',
    de: 'Geantwortet haben: {details}.',
    es: 'Respondieron: {details}.',
  },
  some_failed: {
    en: 'Answered: {details}. Not answering: {failed}.',
    fr: 'Ont répondu : {details}. Ne répondent pas : {failed}.',
    de: 'Geantwortet haben: {details}. Antworten nicht: {failed}.',
    es: 'Respondieron: {details}. No responden: {failed}.',
  },
  already: {
    en: '{name} was already in that state: nothing sent.',
    fr: '{name} était déjà dans cet état : rien envoyé.',
    de: '{name} war schon in diesem Zustand: nichts gesendet.',
    es: '{name} ya estaba en ese estado: no se envió nada.',
  },
  done: {
    en: 'Sent to {name}.',
    fr: 'Envoyé à {name}.',
    de: 'An {name} gesendet.',
    es: 'Enviado a {name}.',
  },
};

/** Connection status shown in the Configuration screen. */
export const STATUS = {
  invalid_address: {
    en: 'Address not understood for player {slots}: type an IP address, with :port if not 80.',
    fr: 'Adresse non comprise pour le lecteur {slots} : saisissez une adresse IP, avec :port si ce n’est pas 80.',
    de: 'Adresse für Player {slots} nicht verstanden: gib eine IP-Adresse ein, mit :Port, wenn nicht 80.',
    es: 'Dirección no comprendida para el reproductor {slots}: introduzca una dirección IP, con :puerto si no es el 80.',
  },
  invalid_key: {
    en: 'Player key of player {slots} ignored: it holds 32 hexadecimal characters.',
    fr: 'Clé du lecteur {slots} ignorée : elle compte 32 caractères hexadécimaux.',
    de: 'Player-Schlüssel von Player {slots} ignoriert: er hat 32 Hexadezimalzeichen.',
    es: 'Clave del reproductor {slots} ignorada: tiene 32 caracteres hexadecimales.',
  },
};

/**
 * Fills `{name}`-style placeholders in every language.
 *
 * @param {Record<string, string>} text A multi-language text.
 * @param {Record<string, string>} values The values.
 * @returns {Record<string, string>} The filled text.
 */
export function fill(text, values = {}) {
  return Object.fromEntries(
    Object.entries(text).map(([lang, value]) => [
      lang,
      value.replace(/\{(\w+)\}/g, (whole, key) => values[key] ?? whole),
    ]),
  );
}
