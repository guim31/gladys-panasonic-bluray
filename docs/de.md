# Panasonic Blu-ray

Verfolge und steuere deine **Panasonic-Blu-ray-Player** (DMP-BDT, DMP-BBT, DP-UB…) aus Gladys, in deinem lokalen
Netzwerk, über die Netzwerk-Fernbedienung, die die Panasonic-Apps nutzen: Ein/Aus, Wiedergabestatus und Position,
Fernbedienungstasten, Szenen, wenn eine Disc startet oder endet.

> Ohne die Hardware entwickelt, nach den Open-Source-Umsetzungen des Protokolls (Home Assistant, openHAB):
> Rückmeldungen im Gladys-Forum willkommen.

## Was du bekommst

Ein Gerät pro Player, mit:

- **Ein/Aus**: an / Standby. Das Einschalten aus dem Standby braucht den **Schnellstart** (siehe unten).
- **Status**: was der Player macht (gestoppt, Lade offen, Wiedergabe, Pause, Vorlauf, Rücklauf, Zeitlupe, Standby,
  aus).
- **Musikplayer von Gladys 5.3**: Wiedergabe (abspielen, Pause, Stopp), Dauer und Position. Die Box „Musik“ im
  Dashboard zeigt den Fortschrittsbalken. Das Protokoll liefert weder Titel noch Spulen zu einer Position.
- **Fernbedienungstasten** als Schaltflächen: abspielen, Pause, Stopp, zurück, weiter, Rücklauf, Vorlauf, Pfeile,
  OK, Zurück-Taste, Hauptmenü, Kontextmenü, Statusanzeige, Beenden.

Der Player wird alle 5 Sekunden abgefragt (2 bis 60, in der Konfiguration); nur Änderungen gehen an Gladys.

## Konfiguration

1. Am Player, im Menü **Setup**:
   - **System → Quick Start (Schnellstart): Ein**, damit der Player im Standby im Netzwerk bleibt und aus Gladys
     eingeschaltet werden kann;
   - Modelle DMP-BDT / DMP-BBT: **Netzwerk → Netzwerkeinstellungen → Einstellungen für entfernte Geräte → Remote
     Device Operation: Ein** (Registrierung automatisch);
   - Modelle DP-UB: **Netzwerk → Voice Control (Sprachsteuerung): Ein**, sonst antwortet der Player gar nicht im
     Netzwerk.
2. Lies seine IP-Adresse unter **Netzwerk → Netzwerkeinstellungen → Netzwerkstatus** ab und reserviere sie in
   deinem Router (DHCP). Der Player antwortet nur Geräten **in seinem eigenen Subnetz**.
3. Öffne in Gladys die **Konfiguration** der Integration und gib die Adresse von bis zu drei Playern ein.
4. Nur Modelle DP-UB: Diese lehnen die Fernbedienungstasten ohne **Player-Schlüssel** ab (32 Hexadezimalzeichen), den
   Panasonic nicht veröffentlicht; der Status funktioniert ohne ihn. Wenn du ihn hast, gib ihn im Schlüsselfeld des
   Players ein.
5. Wähle das Abfrageintervall und die **Sprache der Namen** (Funktionen, Texte) und speichere. Klicke auf **Player
   testen**.
6. Füge die Player unter **Entdecken** zu Gladys hinzu.

## Aktionen

- **Player testen**: fragt jeden eingerichteten Player nach seinem Status und zeigt ihn an, oder welche Player
  nicht antworten.

## Szenen

Auslöser:

- **Wiedergabe gestartet**: Der Player beginnt eine Disc oder Datei abzuspielen, aus Stopp, Menü oder Standby.
  Pause oder Vorlauf beenden die Wiedergabe nicht. Filter nach Player. Variable: Player-Name.
- **Wiedergabe beendet**: Der Player verlässt die Wiedergabe (Disc-Ende, Stopp, Lade geöffnet, Standby). Gleicher
  Filter, gleiche Variable.

Aktionen:

- **Taste drücken**: sendet eine Taste der Panasonic-Fernbedienung (einschalten, Standby, Lade öffnen/schließen,
  Startseite, Farbtasten, Audio, Untertitel, Netflix…). Ein- und Ausschalten nutzen die eigenen Tasten; ein Modell, das sie ablehnt, bekommt den
  Ein/Aus-Umschalter, nur wenn der Player gerade im gegenteiligen Zustand gelesen wurde.

## Dashboard

Das Widget **Panasonic Blu-ray** zeigt den Status des Players, Position und Dauer sowie bis zu vier Schaltflächen:
Wiedergabe/Pause und Stopp während einer Wiedergabe, Auswerfen und Ein/Aus. Auswerfen und Ein/Aus lassen sich in
den Widget-Einstellungen ausblenden.

## Fehlerbehebung

- **Aus (antwortet nicht)**: Der Player ist im Standby ohne Schnellstart, ausgesteckt, oder seine Adresse hat sich
  geändert. Ein DP-UB-Player ohne Sprachsteuerung antwortet nie.
- **HTTP 404 im Test**: Gladys ist nicht im selben Subnetz wie der Player (anderes VLAN, ein Router dazwischen).
- **„Hat den Befehl abgelehnt“**: Die Taste passt nicht zu diesem Bildschirm, oder der Player ist ein DP-UB ohne
  Player-Schlüssel. Manche Tasten gibt es nur bei manchen Modellen (Netflix, Untertitel).
- **Keine Dauer**: Die DP-UB-Modelle liefern nur die Position; die älteren Modelle liefern die Dauer nur bei
  Blu-ray-Discs.
- Mehr Details in den Logs: starte die Integration mit `LOG_LEVEL=debug`.
