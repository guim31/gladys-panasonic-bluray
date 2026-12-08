# Panasonic Blu-ray for Gladys Assistant

An external integration for [Gladys Assistant](https://gladysassistant.com) that follows and controls **Panasonic
Blu-ray players** (DMP-BDT, DMP-BBT, DP-UB…) on the local network, through the network remote the Panasonic apps
use.

![Cover](cover.png)

> **Developed without the hardware**, from the open-source implementations of the protocol and a fake player that
> answers like them: feedback welcome on the Gladys forum.

## What it does

- Up to three players, one Gladys device each, read every 5 seconds (2 to 60, configurable); only changes are sent
  to Gladys.
- Per player: power (on / standby, with the discrete power keys), status (stopped, tray open, playing, paused,
  search, slow motion, standby, off), the Gladys 5.3 music player (playback state, duration, position) and remote
  control keys as buttons.
- Scene triggers "Playback started" and "Playback ended", scene action "Press a remote key" (30 keys: power,
  tray, transport, navigation, colour keys, audio, subtitles…).
- A dashboard widget: status, position, play/pause, stop, eject and power buttons.
- A "Test the players" action; texts and documentation in English, French, German and Spanish.

## Requirements

- Gladys Assistant 5.3.0 or later.
- On the player: **Quick Start** on (to turn it on from Gladys), and **Remote Device Operation** (DMP-BDT /
  DMP-BBT) or **Voice Control** (DP-UB) on.
- The player and Gladys on the **same subnet**: the player answers 404 to any other one.
- DP-UB models: the remote keys need the 32-character **player key** the openHAB binding documents; Panasonic does
  not publish it. Without it, the status still works.

## Installation

In Gladys, open **Integrations → Install from GitHub** and enter
`https://github.com/guim31/gladys-panasonic-bluray`. Then type the address of your players in the configuration,
click **Test the players**, and add them from **Discover**.

User documentation: [English](docs/en.md), [français](docs/fr.md), [Deutsch](docs/de.md), [español](docs/es.md).

## Limits

- The protocol is undocumented by Panasonic, and was never tested here on a real player.
- No title, no artwork, no volume and no seek: the protocol does not give them.
- The duration comes from `cCMD_GET_STATUS`, which the DP-UB models do not have (404), and the older models fill for
  Blu-ray discs only.
- A player in standby without Quick Start is off the network: it shows as off and cannot be turned on from Gladys.
- The early models that refuse the discrete `POWERON` / `POWEROFF` keys get the `POWER` toggle, only when their
  state is known to be the opposite one.

## Development

```bash
npm ci
npm run format:check && npm run lint && npm test
npx -y github:GladysAssistant/integration-store --skip-image-check .
node tools/fake-panasonic-server.js 8080 bd   # a fake player on port 8080 (bd, uhd or legacy)
```

The tests run against the SDK's fake Gladys and a fake player (`test/helpers/fakePanasonic.js`) that answers like
the BD, UHD and early models; they never touch the network.

## Credits

- Protocol: [python-panacotta](https://github.com/u1f35c/python-panacotta) by Jonathan McDowell (GPL-3.0, used by
  the Home Assistant [`panasonic_bluray`](https://www.home-assistant.io/integrations/panasonic_bluray/) integration,
  Apache 2.0) and the openHAB [`panasonicbdp`](https://www.openhab.org/addons/bindings/panasonicbdp/) binding
  (EPL-2.0), for the commands, the player modes, the UHD differences and the player key authentication. No code was
  copied: the protocol was re-implemented from their descriptions.
- Logo on the cover: the official Panasonic logo, from
  [Wikimedia Commons](<https://commons.wikimedia.org/wiki/File:Panasonic_logo_(Blue).svg>), trademark of Panasonic
  Holdings Corporation.

## License

[Apache-2.0](LICENSE). Not affiliated with, nor endorsed by, Panasonic. Panasonic and Blu-ray are trademarks of their
owners.
