# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

### Added

- One Gladys device per computer of your MeshCentral device groups: online (its
  MeshAgent is connected), user session open, logged-in users, operating
  system, last seen, uptime.
- A MeshCentral summary device: computers online and offline.
- Followed groups, a self-signed certificate accepted on option, login tokens
  for accounts with two-factor authentication, a full read every 1 to 10
  minutes, and connections and disconnections shown within seconds.
- Scene triggers: a computer goes offline, a computer is back online (with the
  minutes it was offline).
- Wake (Wake-on-LAN through MeshCentral), restart and shut down a computer, as
  buttons and scene actions, off by default and checked against the rights of
  the MeshCentral account.
- The "MeshCentral computers" dashboard widget: computers online and offline,
  open sessions, and the computers that are offline.
- Feature names and messages in English, French, German and Spanish; user
  documentation in the four languages.
