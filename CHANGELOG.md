# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.0] - 2026-12-02

### Added

- First version of the Rabot Energy integration, created from the Gladys JavaScript template.
- Dynamic tariff device per contract: current, next, lowest and highest upcoming price (EUR/kWh, gross), read from the Rabot cloud.
- Scene triggers `Cheap price started` and `Expensive price started`, with configurable thresholds.
- Scene actions `Refresh the prices` and `Find the cheapest time window` (for example to schedule Rabot Charge).
- Dashboard widget `Rabot prices` and a `Test the connection` button.
- Manifest, documentation and messages in English, French, German and Spanish; the integration is declared cloud-only and limited to Germany.

### Changed

- The Gladys integration SDK stays at 0.16.1, already the latest version.

### Removed

- The demo devices, the weather example and their scene, widget and manifest entries.

[Unreleased]: https://github.com/gboulvin/gladys-rabot-energy/compare/v1.1.0...HEAD
[1.1.0]: https://github.com/gboulvin/gladys-rabot-energy/releases/tag/v1.1.0
