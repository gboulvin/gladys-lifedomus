# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

### Fixed

- An error of Gladys right after the connection (restart, too many requests) no longer stops the integration.

## [1.1.0] - 2026-12-09

### Added

- Local connection to the Lifedomus box (SOAP over HTTPS, certificate pinned by fingerprint), with the site, user and password of the box.
- Discovery of lights, dimmers, RGB strips (on/off), shutters and other motors, temperature, humidity, brightness, CO₂ and pressure sensors, and motion, presence, opening, leak, smoke and carbon monoxide detectors; states polled at the chosen interval, commands sent at once.
- Configuration buttons "Test the connection" and "List sites and users" (to find the site and user keys).
- Scene triggers "Detector triggered" and "Box connection changed", scene actions "Refresh the Lifedomus devices", "Switch a Lifedomus light" and "Move a Lifedomus shutter".
- Dashboard widget "Lifedomus box" (connection, device counts, refresh button).
- Manifest texts and documentation in English, French, German and Spanish; new cover image.

### Changed

- Checked the SDK: `@gladysassistant/integration-sdk` 0.16.1 is already the latest version.

### Removed

- The demo devices, weather example (Open-Meteo) and demo scenes and widget of the template.

[Unreleased]: https://github.com/gboulvin/gladys-lifedomus/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-lifedomus/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-lifedomus/releases/tag/v1.1.0
