# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- MIT `LICENSE` at the repository root.
- `CONTRIBUTING.md` with the human-facing contribution workflow.
- Repository-wide `docs/DOCUMENTATION_STYLE_GUIDE.md` baseline for documentation.

### Changed
- Standardized documented event counts on the verified totals: 97 game events and 44 editor events.
- Corrected `ShapeType` documentation to reflect the 8-value union and the `polygon` + `sides` model.
- Aligned burst-effect documentation with production configuration (25 burst / 50 sparkle particles) and `DEFAULT_CONFIG` (20 / 30, 48px text, 20px amplitude, 5500ms duration).
- Corrected the documented blocked-screw shake duration to 300ms.
- Replaced non-existent `EventEmissionUtils.emitError(...)` references in the migration guide with the real domain helpers (`emitPhysicsError`, `emitSystemError`, `emitSaveError`).
- Reattributed shape lifecycle events (`shape:destroyed`, `shape:fell_off_screen`, `shape:physics:updated`) from the non-existent `ShapeManager` to `LayerManager`.

### Fixed
- Stale code comment in `LevelCompletionBurstEffect.ts` that described the burst duration as 2.5 seconds (actual value is 5500ms).
- Mermaid sequence diagram in the editor event-flow doc that used `parameter` instead of `participant`.
- Encoding artifacts in `docs/editor_event_flows.md` (ACK bytes replaced with the intended checkmarks).

## [0.1.0] - 2026-07-15

### Added
- 2D physics puzzle gameplay: remove screws from layered shapes to fill colored containers.
- Event-driven architecture with a type-safe game event bus (97 game events) and an editor event bus (44 editor events).
- Shape editor mode with drawing tools, property management, and live physics simulation.
- Matter.js physics integration with `poly-decomp-es` for concave body decomposition.
- Mobile-first rendering: full-viewport canvas, dynamic HUD, haptic feedback, and robust device detection.
- Level completion burst and sparkle effect with wave-text animation.
- Shared utilities framework: `DebugLogger`, `HapticUtils`, `ANIMATION_CONSTANTS`, `UI_CONSTANTS`, and easing functions.
- GitHub Pages deployment to `screws.pardev.net` via static export.

[Unreleased]: https://github.com/paulrobello/par-shape-2d/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/paulrobello/par-shape-2d/releases/tag/v0.1.0
