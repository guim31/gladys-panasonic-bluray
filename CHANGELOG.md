# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.0.0] - 2026-12-08

### Added

- Panasonic Blu-ray players (DMP-BDT, DMP-BBT, DP-UB…) on the local network,
  through the network remote of the Panasonic apps: up to three players, read
  every 5 seconds (2 to 60, configurable).
- Per player: power (on / standby), status (stopped, tray open, playing, paused,
  search, standby, off), Gladys 5.3 music player (playback state, duration,
  position) and remote control keys as buttons.
- Optional player key for the DP-UB models, which refuse the keys without it.
- Scene triggers "Playback started" and "Playback ended", scene action "Press a
  remote key".
- Dashboard widget with the status, the position and the play/pause, stop,
  eject and power buttons.
- "Test the players" action, texts and documentation in English, French, German
  and Spanish.

[Unreleased]: https://github.com/guim31/gladys-panasonic-bluray/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/guim31/gladys-panasonic-bluray/releases/tag/v1.0.0
