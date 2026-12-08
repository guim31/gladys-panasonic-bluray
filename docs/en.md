# Panasonic Blu-ray

Follow and control your **Panasonic Blu-ray players** (DMP-BDT, DMP-BBT, DP-UB…) from Gladys, on your local network,
through the network remote the Panasonic apps use: power, playback state and position, remote control keys, scenes
when a disc starts or ends.

> Developed without the hardware, from the open-source implementations of the protocol (Home Assistant, openHAB):
> feedback welcome on the Gladys forum.

## What you get

One device per player, with:

- **Power**: on / standby. Turning on from standby needs **Quick Start** on (see below).
- **Status**: what the player does (stopped, tray open, playing, paused, fast forward, rewind, slow motion,
  standby, off).
- **Music player of Gladys 5.3**: playback (play, pause, stop), duration and position. The dashboard "Music" box
  shows the progress bar. The protocol gives no title and no seek.
- **Remote keys** as buttons: play, pause, stop, previous, next, rewind, fast forward, arrows, OK, back, top menu,
  pop-up menu, status display, exit.

The player is read every 5 seconds (2 to 60, in the configuration); only what changes is sent to Gladys.

## Configuration

1. On the player, in **Setup**:
   - **System → Quick Start: On**, so the player keeps its network in standby and can be turned on from Gladys;
   - DMP-BDT / DMP-BBT models: **Network → Network Settings → Remote Device Settings → Remote Device Operation:
     On** (registration type: automatic);
   - DP-UB models: **Network → Voice Control: On**, otherwise the player does not answer the network at all.
2. Read its IP address in **Network → Network Settings → Network Status** and reserve it in your router (DHCP).
   The player only answers devices **on its own subnet**.
3. In Gladys, open the integration's **Configuration** and type the address of up to three players.
4. DP-UB models only: they refuse the remote keys unless they come with a **player key** (32 hexadecimal
   characters), which Panasonic does not publish; the status works without it. If you have it, type it in the key
   field of the player.
5. Choose the reading interval and the **language of the names** (features, texts), then save. Click **Test the
   players**.
6. In **Discover**, add the players to Gladys.

## Actions

- **Test the players**: asks each configured player for its status and shows it, or which players do not answer.

## Scenes

Triggers:

- **Playback started**: the player starts playing a disc or a file, from a stop, the menu or standby. A pause or a
  fast forward does not end the playback. Filter by player. Variable: player name.
- **Playback ended**: the player leaves the playback (end of the disc, stop, tray opened, standby). Same filter and
  variable.

Actions:

- **Press a remote key**: sends a key of the Panasonic remote (turn on, standby, open/close the tray, home, colour
  keys, audio, subtitles, Netflix…). Turning on and off use the dedicated keys; a model that refuses them gets the power toggle, only when the player has just been read in the opposite state.

## Dashboard

The **Panasonic Blu-ray** widget shows the status of the player, the position and duration, and up to four
buttons: play/pause and stop while a disc plays, eject and power. The eject and power buttons can be hidden in the
widget settings.

## Troubleshooting

- **Off (not answering)**: the player is in standby with Quick Start off, unplugged, or its address changed. A
  DP-UB player with Voice Control off never answers.
- **HTTP 404 in the test**: Gladys is not on the same subnet as the player (another VLAN, a router in between).
- **"Refused the command"**: the key does not apply on this screen, or the player is a DP-UB model without player
  key. Some keys exist on some models only (Netflix, subtitles).
- **No duration**: the DP-UB models give the position only; the older models give the duration of Blu-ray discs
  only.
- More details in the logs: start the integration with `LOG_LEVEL=debug`.
