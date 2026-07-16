# Project Audit Report

> **Project**: par-shape-2d (2D physics puzzle game + shape editor)
> **Date**: 2026-07-15
> **Stack**: Next.js 16 · React 19 · TypeScript 5 · Matter.js (physics) · poly-decomp-es · Tailwind v4 · ESLint flat config · GitHub Pages static export (`screws.pardev.net`)
> **Audited by**: Claude Code Audit System (4 parallel expert agents + par-mem graph analysis)

---

## Executive Summary

The project is a well-architected client-side physics game with genuinely strong foundations: a clean `game` / `editor` / `shared` / `types` layering, a typed event-driven core (discriminated-union events with priority, loop detection, and per-handler error isolation), a fail-closed `StateManager<T>`, and excellent security hygiene for a static export (zero secrets, zero network calls, no dangerous DOM sinks, strong validation on the shape-import path). The bones are good.

The most critical finding is the **complete absence of automated tests on a ~43K-LOC / 138-file codebase with non-trivial physics and event-cascade logic** — compounded by a global event-bus singleton that makes the game/editor systems effectively untestable in isolation. On top of that, four user-facing/structural defects need immediate attention: a **theme toggle that tears down and rebuilds the entire editor** (losing the user's work), **conflicting npm+pnpm lockfiles**, **React↔game communication via dispatched synthetic `KeyboardEvent`s** (fragile and untestable), and documentation that **systematically disagrees with the code** on measurable facts (97 game events, not "120+"; 8 shape types, not 12–13; particle counts; a `ShapeManager` class that does not exist). No LICENSE file exists despite a public deployment.

Estimated effort to remediate the top tier: a focused 1–2 sprints lands the theme-toggle one-liner, lockfile consolidation, LICENSE, the Makefile/test runner, the `require()` fix, and the documentation accuracy sweep. The test suite and the testability/DI refactor are the medium-term unlock for everything else (complexity reduction, PropertyPanel split, `useSyncExternalStore` migration).

**Overall health: Fair** — strong architectural intent and a clean security baseline, held back by a test gap, a few structural anti-patterns, and inaccurate docs.

### Issue Count by Severity

| Severity | Architecture | Security | Code Quality | Documentation | Total |
|----------|:-----------:|:--------:|:------------:|:-------------:|:-----:|
| 🔴 Critical | 3 | 0 | 2 | 3 | **8** |
| 🟠 High     | 9 | 0 | 3 | 7 | **19** |
| 🟡 Medium   | 12 | 2 | 3 | 5 | **22** |
| 🔵 Low      | 5 | 4 | 1 | 10 | **20** |
| **Total**   | **29** | **6** | **9** | **25** | **69** |

> Cross-domain consolidation note: findings that span domains are counted once under their primary domain. "No automated tests" (Architecture ↔ Code Quality), "console-logging discipline" (Architecture ↔ Code Quality), "missing Makefile" (Architecture ↔ Documentation), and "oversized files" (Architecture ↔ Code Quality) are unified here and cross-referenced in the detail sections.

---

## 🔴 Critical Issues (Resolve Immediately)

### [ARC-001] Conflicting, stale package-manager lockfiles
- **Area**: Architecture
- **Location**: `package-lock.json` (npm, current as of `3e70a47`) + `pnpm-lock.yaml` (pnpm, last touched `29c2b1a`, ~8 months stale) + `pnpm-workspace.yaml`
- **Description**: Both npm and pnpm lockfiles are tracked. The npm lockfile is current; the pnpm lockfile is months out of date. `AGENTS.md` documents `npm run …`; the pnpm workspace file is leftover from an earlier setup.
- **Impact**: Reproducibility is broken — `pnpm install` resolves a different dependency tree than `npm ci`, producing "works on my machine" defects and ambiguous supply-chain audits.
- **Remedy**: Commit to npm (matches current lockfile + docs). Delete `pnpm-lock.yaml` and `pnpm-workspace.yaml`. Optionally add a CI check or `package.json` field forbidding a second lockfile.

### [ARC-002] React ↔ GameManager communicate via dispatched synthetic `KeyboardEvent`s
- **Area**: Architecture
- **Location**: `src/components/game/GameCanvas.tsx:129-146` (`handleRestart`), `:437-456` (`toggleDebug`), `:157-161`; consumed by the `keydown` listener in `src/game/core/GameManager.ts:235-262`
- **Description**: UI buttons do not call `GameManager` methods. They construct `new KeyboardEvent('keydown', { key: 'r' })`, dispatch it on `window`, and rely on the GameManager's keydown listener to run the real logic. A `setTimeout(…, 50)` follows the dispatch to "let the event process" (`GameCanvas.tsx:286-288, 451-453`).
- **Impact**: Any other `window` keydown listener (browser shortcuts, devtools, future code) can intercept or `preventDefault` the synthetic event and silently break the button. It is untestable without a real DOM, and it inverts control: the canonical API for "restart" is a keyboard key rather than a method. The 50 ms `setTimeout` confirms the timing is fragile.
- **Remedy**: Add explicit public methods on `GameManager` (`restart()`, `toggleDebug()`, `startGame()`) — most logic already lives in `handleRestartGame`/`handleKeyDown`; extract it. Call those methods directly from the React handlers. Keep keyboard shortcuts as a thin input layer that calls the same methods.

### [ARC-003] Editor is destroyed and fully rebuilt on every theme (dark-mode) toggle
- **Area**: Architecture
- **Location**: `src/app/editor/components/EditorCanvas.tsx:25-69` (init `useEffect` dependency array `}, [theme]);` at line 69)
- **Description**: The main init effect lists `theme` in its dependency array. When `useDarkMode()` flips, the cleanup runs `manager.destroy()` then re-creates `new EditorManager()`, re-initializes the editor, re-inits poly-decomp, and re-subscribes — even though the very next effect (`:72-76`) already calls `setTheme(theme)` incrementally.
- **Impact**: Toggling dark mode tears down the entire editor canvas, physics world, tool manager, and subscriptions, then rebuilds them — **losing the user's in-progress drawing, selection, and scroll position**. Both a UX bug and a performance cliff.
- **Remedy**: Change the init effect's dependency array to `[]` (mount-once). The effect at lines 72-76 already handles theme updates incrementally via `editorManager.setTheme(theme)`.

### [QA-001] No automated test suite
- **Area**: Code Quality (also flagged by Architecture)
- **Location**: `package.json` (no `test` script); zero `*.test.ts`/`*.spec.ts`/`__tests__` under `src/`
- **Description**: A ~43K-LOC codebase with deterministic Matter.js physics, an event bus with loop detection, a fail-closed state machine, polygon decomposition, and geometry/collision math has zero automated tests. The only "test" path is manual (debug keys).
- **Impact**: Every change to physics, event flow, or state transitions is verified only by manual play. Recent "shape bounds and HUD height" and "screw animation rendering" fixes had no regression net. Refactoring the complexity hotspots (below) is unsafe without characterization tests.
- **Remedy**: Add Vitest (matches the Next.js/TS stack). Priority order: (1) pure utils — `CollisionUtils`, `ShapeValidator`, `StateManager` transitions; (2) `SharedEventBus` loop-detection + async queue; (3) `ShapeFactory.generateDimensions` snapshot tests. Add `npm run test` and wire it into CI alongside `lint` and `build`.

### [QA-002] `require('matter-js')` inside a class method
- **Area**: Code Quality
- **Location**: `src/game/entities/Layer.ts:272`
- **Description**: `const { Body } = require('matter-js'); // eslint-disable-line @typescript-eslint/no-require-imports` runs on every call to `redistributeShapes()`, inside a `forEach`. The module is not imported at the top of the file.
- **Impact**: A synchronous CommonJS `require` in ESM/TypeScript source, suppressed with an inline disable. Fragile under bundlers/native ESM, breaks tree-shaking, and leaks the dependency on a hot path.
- **Remedy**: Add `import { Body } from 'matter-js';` at the top of `Layer.ts` and remove the `require` + eslint-disable.

### [DOC-001] Event counts disagree with the code across the most-read docs
- **Area**: Documentation
- **Location**: `README.md:155`; `CLAUDE.md:33`; `AGENTS.md:49`; `docs/game_architecture.md:37,57`; `docs/game_event_flows.md:50`; `docs/event-emission-migration-guide.md:9`
- **Description**: README/CLAUDE.md/AGENTS.md claim "120+ game events." `docs/game_architecture.md` and the migration guide claim "96 game-specific event types." The actual `GameEvent` union (`src/game/events/EventTypes.ts`) has **97 members**. Editor count: docs say "40+"; actual is **44** (correctly stated in `docs/editor_event_flows.md:28`).
- **Impact**: Contributors are immediately misled about the system's surface area; the wrong number is repeated in the most-read files.
- **Remedy**: Pick one canonical location (suggested: `docs/game_event_flows.md`) to state "97 game events / 44 editor events"; have other docs link or omit the number. Remove "120+" everywhere.

### [DOC-002] No LICENSE file and no `license` field
- **Area**: Documentation
- **Location**: Missing (`/LICENSE`, `package.json` `license`)
- **Description**: No LICENSE at repo root; `package.json` has no `license` field. The user's global default is MIT and the repo is deployed to a public custom domain.
- **Impact**: Code is effectively "all rights reserved" by default — blocks reuse and creates legal ambiguity for the deployed site; tooling that reads `package.json.license` gets nothing.
- **Remedy**: Add an MIT `LICENSE` at repo root and `"license": "MIT"` to `package.json`.

### [DOC-003] Migration guide references a non-existent API
- **Area**: Documentation
- **Location**: `docs/event-emission-migration-guide.md:55-60, 296`
- **Description**: The guide shows `EventEmissionUtils.emitError(this.eventBus, 'physics', new Error(...), {...})`. There is no generic `emitError` on `EventEmissionUtils` (`src/shared/utils/EventEmissionUtils.ts`) — only domain helpers (`emitSystemError`, `emitPhysicsError`, `emitSaveError`).
- **Impact**: Copy-pasting the canonical migration example fails to compile. New contributors hit a type error immediately and lose trust in the docs.
- **Remedy**: Replace `emitError(...)` with `emitPhysicsError(...)` (or whichever domain helper fits), or document the existing helpers by name and remove the generic form.

---

## 🟠 High Priority Issues

### Architecture

- **[ARC-004] `SharedEventBus.emit` hardcodes game-specific entity keys** — `src/shared/events/SharedEventBus.ts:154-185`. The "generic" bus reaches into payloads for `bodyId`, `screwId`, `shapeId`, `constraintId`, `collisionId`, and nested `screw?.id`/`shape?.id`/`layer?.id` to build the loop-detection key. Any new entity type requires editing the shared bus; entity-less events fall back to `'generic'`, so unrelated same-type events share a counter. The `setTimeout(0)` loop-counter reset (`:202-204`) is also fragile. Move key extraction behind an overridable `getLoopKey(event)` strategy; reset by stack-depth/end-of-emit rather than `setTimeout(0)`.

- **[ARC-005] `EditorEventBus.emit` is async; parent's is sync (Liskov violation)** — `src/editor/core/EditorEventBus.ts:54-60`. `SharedEventBus.emit(): void`; the subclass overrides as `async emit<T>(event, source?): Promise<void>`. Callers typed against the base won't `await` and TS won't flag the behavioral change. Drop `async` and the extra `source` param (or add a distinct `emitWithSource`); keep the signature identical.

- **[ARC-006] Global singletons with no DI — untestable** — `src/game/events/EventBus.ts` (exports `eventBus = EventBus.getInstance()` at module load), `src/editor/core/EditorEventBus.ts:11-27`, `src/game/core/BaseSystem.ts:5,94` (hard-imports the singleton). Cannot run two game instances on a page, cannot reset between HMR reloads without leaking subscriptions, and cannot substitute a fake bus in tests. This is the upstream blocker for the no-tests critical. Have `SystemCoordinator` own the bus and inject it into each `BaseSystem` via constructor.

- **[ARC-007] `executeIfActive` ceremony on ~107 call sites** — `src/game/core/BaseSystem.ts:202-217`; ~107 inbound references. Every public method is wrapped, returning `T | undefined` and logging when the system is destroyed/uninitialized — yet `SystemCoordinator.update` already short-circuits destroyed systems. Callers must guard `undefined` for a condition the dispatcher prevents; `initializeCanvas` embeds its whole body (and a `throw`) inside the wrapper, so real failures become silent warnings. Centralize the liveness check at the dispatcher; remove per-method `executeIfActive`; keep a cheap `if (this.isDestroyed) return;` only where a system is reached outside the dispatcher.

- **[ARC-008] `StateManager.getState()`/`get()` deep-clones on every read** — `src/shared/utils/StateManager.ts:122-131` (and the hand-rolled `deepClone` at `:476-490`, called from `update`/`reset`/`undo`/`redo`/`pushHistory`). On a 60 FPS loop with multiple systems reading state per frame, this is significant GC pressure; the hand-rolled clone also misses typed-array/circular cases. Switch to `structuredClone`, or return a frozen shallow view and require updates via `update()`.

- **[ARC-009] React 19 `react-hooks/set-state-in-effect` rule disabled project-wide** — `eslint.config.mjs:13-20`, with a comment acknowledging the event-driven architecture "depends on this pattern" and that migrating to `useSyncExternalStore` "would be a separate refactor". Components do exactly what the rule warns about: `GameCanvas.tsx:174-257` seeds/re-seeds state in effects and **polls game state via `setInterval(200)` / `setInterval(100)`** on top of an event bus. Introduce a `useGameState(selector)` hook on `useSyncExternalStore`; replace the polls with subscriptions; re-enable the rule.

- **[ARC-010] ~680 ungated `console.*` calls despite a `DebugLogger`** — repo-wide. The project has a proper `DebugLogger` and `DEBUG_CONFIG` gates and `CLAUDE.md` mandates gating — yet `SystemCoordinator` logs ~15 raw `console.log`s during a normal init and `GameManager.handleRestartGame` logs `🔄 Restart requested` directly. Make `console.*` an eslint error (`no-console: ['error', { allow: ['warn','error'] }]`) with allowlisted exceptions; triage via the existing `count_console_logs.py` and route through `DebugLogger`.

- **[ARC-011] No `Makefile` and no `typecheck`/`fmt`/`test` scripts** — repo root + `package.json` (scripts are only `dev`, `build`, `start`, `lint`). Violates the user's global rule 11. Type errors surface only at build time; no single command verifies the project. Add a `Makefile` with `build`/`test`/`lint`/`fmt`/`typecheck`/`checkall` + a `pre-commit` target, and add `"typecheck": "tsc --noEmit"`, `"fmt"`, `"test"` scripts.

- **[ARC-012] CI has only a deploy workflow; no lint/build/test gate** — `.github/workflows/deploy-pages.yml` is the only workflow. A broken change can merge as long as it deploys. Add `.github/workflows/ci.yml` running `make checkall` (or `npm run lint && npm run typecheck && npm run build && npm run test`) on every PR. (Depends on ARC-011.)

### Code Quality

- **[QA-003] 15 functions at Critical cyclomatic complexity (>20)** — top offenders: `ShapeFactory.generateDimensions` (**36**), `CollisionUtils.isCircleIntersectingShape` (**35**), `ButtonStyles.getButtonClasses` (**34**), `Shape.getPerimeterPoints` (**30**), `ShapeEditorManager.createShape` (**28**), `ScrewEventHandler.handleRemainingScrewCountsRequested` (**27**), `ScrewManager.handleScrewClicked` (**27**), `PropertyManager.validateProperty` (**24**), `ShapeRenderer.getShapePath` (**23**), `ShapeValidator.validateStrategySpecificFields` (**23**), `ScrewPhysicsService.updateScrewPositions` (**22**), `ShapeValidator.validateShapeDefinition` (**22**), `ScrewPhysicsService.removeConstraintOnly` (**20**). Mostly large `switch(category)`/`switch(type)` statements. Convert each switch-on-type to a strategy registry keyed by shape type (`Map<ShapeType, DimensionStrategy>` etc.); `getPerimeterPoints` already has a partial home in `PerimeterStrategy.ts` — finish that migration. Run after characterization tests exist.

- **[QA-004] `PropertyPanel.tsx` — 880-line God component with 30 `as unknown as` casts** — `src/app/editor/components/PropertyPanel.tsx`. One component handles every shape-type's property editing with 30 `currentShape as unknown as Record<string, unknown>` casts (`dimensions.width.min`, `dimensions.height.max`, etc.) — a type-safety hole where TS cannot check any access; renaming a dimension field produces no compile error. (1) Fix the root cause by extending `ShapeDefinition`'s type / writing a typed accessor so casts are unnecessary; (2) split into one sub-panel per shape category (~150 lines each).

- **[QA-005] File-level `eslint-disable @typescript-eslint/no-explicit-any`** — `src/shared/utils/CollectionUtils.ts:1`, `CollisionUtils.ts:1`, `ThrottleUtils.ts:1`, `ValidationUtils.ts:1`, `StateManager.ts:1`. Five shared utilities disable the rule for the whole file. `StateManager<T>` — the project's fail-closed state machine — uses `(this.state as any)[property]` in ~9 places, so the generic `T` provides no real guarantee inside its own implementation. Project-wide there are 14 `: any`, 18 `as any`, 52 `as unknown`, 168 `as`, 15 non-null assertions. Replace `as any` in `StateManager` with proper generics (`keyof T`, `T[K]`); remove file-level disables and re-enable per-line only where unavoidable.

### Documentation

- **[DOC-004] Burst-effect particle counts inconsistent** — `docs/game_architecture.md:677,682`; `docs/game_event_flows.md:549-550` say **40 burst / 100 sparkle**, contradicting the correct **25 / 50** at `game_event_flows.md:726,768` and `README.md:103-104`. Production config (`ContainerManager.ts:710-711,793-794`) is `burstParticleCount: 25, sparkleParticleCount: 50`. Standardize all four locations on 25/50.

- **[DOC-005] `BurstEffectConfig` defaults table stale** — `docs/game_architecture.md:757-769` lists `burstParticleCount: 10, sparkleParticleCount: 18, textFontSize: 64px, textWaveAmplitude: 15px`; actual `DEFAULT_CONFIG` (`LevelCompletionBurstEffect.ts:42-51`) is `20, 30, 48, 20`. The doc says duration default "5500ms" while a code comment on the same line incorrectly says "2.5 seconds." Regenerate the table from `DEFAULT_CONFIG`; fix the stale comment in `LevelCompletionBurstEffect.ts:42` (the value is `ANIMATION_CONSTANTS.levelCompletion.burstDuration` = 5500ms). Fix together so table and comment stay in sync.

- **[DOC-006] Shake duration wrong** — `docs/game_architecture.md:889` says "400ms"; `Constants.ts` has `shake.duration = 300` and `README.md:96` correctly states 300ms. Change 400ms → 300ms in the mermaid sequence diagram.

- **[DOC-007] Event-flow diagrams reference a `ShapeManager` class that does not exist** — `docs/game_event_flows.md:627` (`participant ShM as ShapeManager`) emitting `shape:physics:updated`, `shape:fell_off_screen`, `shape:destroyed`. No `ShapeManager` exists; `shape:destroyed` is emitted by `LayerManager` (`src/game/systems/LayerManager.ts:584`). Replace `ShM as ShapeManager` with `LM as LayerManager` (and/or `Sh as Shape`) and re-attribute the events.

- **[DOC-008] No operational/deployment documentation** — The project deploys to GitHub Pages with custom domain `public/CNAME` = `screws.pardev.net` via `.github/workflows/deploy-pages.yml`, build is `output: 'export'`. None of this is in README/CLAUDE.md/AGENTS.md, and there's no env-var reference. Add a "Deployment" section to README. (Depends on resolving the no-op `basePath` ternary — ARC-025 — so the doc reflects the real config.)

- **[DOC-009] Missing CHANGELOG / CONTRIBUTING / CODE_OF_CONDUCT** — Version is `0.1.0` with no history; `AGENTS.md` is agent-oriented. Add `CHANGELOG.md` (at least `## [Unreleased]` + `## [0.1.0] - <date>`), `CONTRIBUTING.md` (human-facing summary of commit/PR rules from `AGENTS.md`), and consider a CODE_OF_CONDUCT.

- **[DOC-010] JSDoc coverage on core game systems effectively zero** — `GameManager` ~1 JSDoc / 54 public methods (~2%), `GameStateCore` 1/37 (~3%), `ScrewManager` 1/99 (~1%), `LayerManager` no method docs. Public methods like `handleRestartGame`, `setDependencies`, `triggerDebugBurstEffect` are undocumented — in tension with `docs/game_architecture.md:1744` claiming "Comprehensive documentation." Add JSDoc to `BaseSystem` subclass public methods, prioritizing lifecycle (`onInitialize`/`onDestroy`), state mutators, and GameManager input handlers. The shared utilities are the model. **Run after event names/counts settle (DOC-001).**

---

## 🟡 Medium Priority Issues

### Architecture

- **[ARC-013] Duplicate `CanvasUtils` modules, same name** — `src/shared/utils/CanvasUtils.ts` (548-line class: `DrawStyle`, `TextStyle`, `RoundedRectOptions`) and `src/shared/rendering/core/CanvasUtils.ts` (247 lines of pure functions: `withContext`, `withTransform`, `withClip`, `setupHighDPI`). Auto-importers and humans pick the wrong one. Rename to reflect purpose (e.g., `CanvasDrawing` vs `CanvasContext`).
- **[ARC-014] `Vector2` defined in two places** — `src/types/game.ts:3-6` and `src/shared/validation/ParameterValidator.ts:8-11` (structurally identical). Delete the latter; import from `@/types/game`.
- **[ARC-015] `deepClone` implemented twice** — `StateManager.ts:476-490` and `TypeUtils.ts:193-`. Two subtly different hand-rolled clones; both replaceable by `structuredClone`. Consolidate to one `cloneDeep` in `src/shared/utils/`.
- **[ARC-016] `SystemCoordinator` mixes stringly-typed and typed access** — `SystemCoordinator.ts:96-102,198-227`. Keeps a `Map<string, BaseSystem>` with unchecked `getSystem<T>(name)` casts *and* typed getters. Pick one (prefer typed getters + `SystemName` union).
- **[ARC-017] `GameManager` still 665 lines with mixed responsibilities** — `GameManager.ts`. Even after delegation it owns input listeners, keyboard shortcuts, coordinate transformation, screw-finding (`findScrewAtPoint`, ~70 lines), restart/over/complete handlers, and `handleDebugLevelComplete` emitting dummy values (`totalScrews: 100, finalProgress: 100`). Extract `InputManager` + `ScrewPicker`; gate/strip the debug dummy values.
- **[ARC-018] `updateCanvasSize(width, height)` discards its parameters** — `GameManager.ts:160-167` does `void width; void height; this.renderManager.updateCanvasSize();`. Misleading API. Pass through or drop the params (update `SystemCoordinator.updateCanvasSize` and `GameCanvas.tsx:406` to match).
- **[ARC-019] `StateManager.reset()` notifies with `oldValue === newValue`** — `StateManager.ts:301-321`. After `this.state = this.deepClone(this.initialState)`, the loop reads `oldValue`/`newValue` from `this.state`/`this.initialState` — equal-by-clone, so change records carry no information. Capture `oldState` before reassigning, then diff.
- **[ARC-020] `StateManager.derive()` leaks the parent subscription** — `StateManager.ts:458-472`. Calls `subscribeAll(...)` with no way to unsubscribe; the derived manager + closure keep the parent's subscriber list alive. Return `{ manager, dispose }`.
- **[ARC-021] 85 inline `style={{...}}` blocks; Tailwind v4 configured but unused** — `GameCanvas.tsx` (~30), `EditorCanvas.tsx` (~25), `PropertyPanel.tsx`, etc. Inline hex colors and `zIndex` literals instead of design tokens. Promote repeating styles to `ButtonStyles.ts`, the editor `theme.ts`, or Tailwind classes; move `GameCanvas.tsx` color literals (`#2C3E50`, `#3498DB`, …) into constants.
- **[ARC-022] Two sources of truth for "start screen showing"** — `GameCanvas.tsx:114` (`showStartScreen` state) vs `gameState.gameStarted`, reconciled by a 200 ms `setInterval` poll (`:355-379`). Until the poll fires, UI and state disagree. Drive the overlay from a `useSyncExternalStore` subscription, or move visibility entirely into React. (Depends on ARC-002 — both touch `handleRestart`/`handleStart`.)
- **[ARC-023] 37 `any`/`eslint-disable` lines violate the project's own CLAUDE.md** — concentrated in highest-centrality files (`StateManager`, `CollectionUtils`, `ValidationUtils`, `CollisionUtils`, `ThrottleUtils`, `GameEventCoordinator`, `ShapeFactory`, `ScrewEventHandler`, `Layer`). Type the generics properly.
- **[ARC-024] 30 `setTimeout`/`setInterval` scattered through `src/`** — several are 0-or-50 ms "let it settle" hacks; the `setTimeout(0)` inside `SharedEventBus.emit` and in `GameManager` is not cancellable. Audit for orphaned timers; add a `TimerRegistry` for non-React timers (or route through the existing `GameTimerManager`).

### Security

- **[SEC-001] No Content-Security-Policy or security headers** — `next.config.ts` (no `headers()`); static GitHub Pages deployment. No CSP, `X-Frame-Options`/`frame-ancestors`, `X-Content-Type-Options`, or `Referrer-Policy`. No realistic exploit today (no untrusted-to-DOM flows, no auth), but a defense-in-depth gap. Add a `<meta http-equiv="Content-Security-Policy">` in `src/app/layout.tsx` (only viable path on Pages): `default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'none'`, plus `<meta name="referrer" content="strict-origin-when-cross-origin">`.
- **[SEC-002] 6 build-chain `npm audit` vulnerabilities** — `package-lock.json`: `flatted` (high, prototype-pollution + DoS), `picomatch` (high, glob injection + ReDoS), `tar` (high, path-traversal/symlink CVEs), `brace-expansion` (moderate, DoS), `postcss` (moderate, build-time XSS via unescaped `</style>`), `next` (flagged transitively for `postcss`). **None ship to the client** — all build/tooling-time. Run `npm audit fix` (non-breaking for flatted/picomatch/tar/brace-expansion). Do **not** `--force` (it would downgrade `next`); instead bump `next` to the latest 16.x patch. Do the fix in an isolated commit so lockfile churn doesn't entangle other work.

### Code Quality

- **[QA-006] 23 files exceed 500 LOC (6 exceed 800)** — `LayerManager.ts` (1257), `ScrewManager.ts` (903), `GeometryRenderer.ts` (894), `ContainerManager.ts` (893), `PropertyPanel.tsx` (880), `ShapeFactory.ts` (821), plus `GameRenderManager.ts` (770), `EventTypes.ts` (739), `GameCanvas.tsx` (721). Several "managers" mix multiple responsibilities (`LayerManager` mixes lifecycle, generation bookkeeping, and screw-readiness tracking). Extract cohesive collaborators (e.g., a `LayerScrewReadinessTracker`).
- **[QA-007] `as unknown as` double-casts outside PropertyPanel — one is a latent bug** — `PlaygroundArea.tsx:77-82` casts native `Event` listeners to `React.MouseEvent` (4 casts); the two have different shapes, so `currentTarget`/React fields silently return `undefined`. Attach handlers via React props (`onMouseDown`/`onMouseMove`/`onWheel`) or write proper native-event handlers. Also in `ScrewManager.ts` (4), `PropertyManager.ts` (3).
- **[QA-008] `Layer` constructor takes 7 args** — `src/game/entities/Layer.ts:22` (`id, index, depthIndex, physicsLayerGroup, colorIndex, startFadeIn=false, isRestored=false`). Two trailing booleans are easy to swap. Group into a `LayerInit` config object.

### Documentation

- **[DOC-011] `ShapeType` count wrong** — `README.md:74`; `docs/game_architecture.md:443` list ~13 types. The actual `ShapeType` union (`src/types/game.ts:18`) is **8 values** (`'rectangle' | 'circle' | 'polygon' | 'capsule' | 'arrow' | 'chevron' | 'star' | 'horseshoe'`); triangle/square/pentagon/hexagon/heptagon/octagon are all `'polygon'` with a `sides` property. Update and explain `sides`.
- **[DOC-012] Architecture doc falsely claims Prettier is used** — `docs/game_architecture.md:1644` ("ESLint and Prettier"). Prettier is not in any config. Drop "and Prettier" (or add Prettier if formatting enforcement is desired).
- **[DOC-013] Editor event-flow mermaid typo** — `docs/editor_event_flows.md:210` `parameter GM as GridManager` → `participant GM as GridManager`. `parameter` breaks diagram rendering.
- **[DOC-014] Encoding artifacts in editor event-flow doc** — `docs/editor_event_flows.md:282-302` contain literal `\x05` (ACK) bytes where checkmark emojis were intended (≥9 occurrences). Replace with `✅` (or remove).
- **[DOC-015] `CLAUDE.md` "Recent Architecture Updates" stale + acts as changelog** — `CLAUDE.md:43-56` dated "2025-01" (~18 months old) and contradicts `docs/game_architecture.md:7` ("NOT a changelog"). Remove the dated block (those fixes are steady-state) or move to a real `CHANGELOG.md`.

---

## 🔵 Low Priority / Improvements

### Architecture
- **[ARC-025] `next.config.ts:8` dead ternary** — `basePath: process.env.NODE_ENV === 'production' ? '' : ''`. Both branches `''`. Set a real production basePath or remove. (Its resolution also unblocks DOC-008.)
- **[ARC-026] Stray repo-root files** — `t~` (vim backup containing MCP server JSON config — possible URL/secret leak, should not be tracked) and `count_console_logs.py` (one-off utility; belongs in `scripts/`).
- **[ARC-027] `SharedEventBus.waitFor` types `NodeJS.Timeout`** — `SharedEventBus.ts:411`, a browser app. Use `ReturnType<typeof setTimeout>`.
- **[ARC-028] `AGENTS.md` substantially duplicates `CLAUDE.md`** — Consolidate or split clearly (agent-only vs human-contributor guidance).
- **[ARC-029] `tsconfig.json` `allowJs: true`** — Lets untyped JS slip into an otherwise fully-TS codebase. Consider turning it off.

### Security
- **[SEC-003] Debug panel uses `.innerHTML` with interpolated values** — `src/shared/events/EventDebugger.ts:358,396`. Values are internal event-system constants, not user input (no current vector); panel is dev-only (`NODE_ENV === 'development'` / `DEBUG_CONFIG.logEventFlow` defaults off). Defense-in-depth: switch dynamic parts to `textContent`.
- **[SEC-004] `SaveLoadManager` parses localStorage with raw `JSON.parse`** — `SaveLoadManager.ts:173,293,329`. Non-sensitive data; `validateSaveData()` checks structure afterward; a malicious user can only corrupt their own save. Acceptable as-is; optionally route through `JsonUtils.parseFileContent`.
- **[SEC-005] Dev server binds to all interfaces; LAN IP committed** — `package.json` (`next dev --hostname 0.0.0.0`); `next.config.ts` `allowedDevOrigins` includes `192.168.1.106`. Dev-only; minor info leak. Use `localhost`/`127.0.0.1` when LAN testing isn't needed; remove the hardcoded LAN IP.
- **[SEC-006] No GitHub Actions SHA pinning** — `.github/workflows/deploy-pages.yml` uses floating majors tags (`@v5`, `@v4`). Permissions are appropriately scoped. Pin each `uses:` to an exact tag or commit SHA.

### Code Quality
- **[QA-009] 4 dead variables in `ShapeFactory.ts`** — `:667-670` (`playAreaX`, `playAreaY`, `playAreaWidth`, `playAreaHeight`); lint warnings, never read. Delete the four lines. (Note: par-mem `find_dead_code` also flagged `count_console_logs.py::main` and `scripts/size_report.js::generateSizeReport` — intentional standalone CLI scripts, false positives.)

### Documentation
- **[DOC-016]** No badges in README (build status/license/version) — a Pages/Actions badge is trivial given the CI.
- **[DOC-017]** No prerequisites section — Node 22 is required (deploy workflow `:24`) but never stated.
- **[DOC-018]** Stray `t~` at repo root (also ARC-026) — delete or move under `.config/`.
- **[DOC-019]** `prompts/full_audit_and_bugfix_todo.md` and `claude_scratch/` are unreferenced — document as scratch space or `.gitignore`.
- **[DOC-020]** README "Mobile Support"/"Technical Architecture" duplicate much of `docs/game_architecture.md` — trim README to gameplay + quickstart and link out.
- **[DOC-021]** `todos.md` reads as an admin file — move to `.claude/` or a clearly-internal `TODO.md`.
- **[DOC-022]** README "Getting Started" mixes gameplay instructions ("Click or tap") with no developer quickstart until the very bottom.
- **[DOC-023]** Inconsistent doc-heading style across `docs/` — apply the new `docs/DOCUMENTATION_STYLE_GUIDE.md`.
- **[DOC-024]** `docs/MatterJs_docs/` is vendored upstream reference (30 files) — note in README that it is not maintained project docs.
- **[DOC-025]** `docs/DOCUMENTATION_STYLE_GUIDE.md` was added during the audit's pre-flight; existing docs not yet audited against it.

---

## Detailed Findings

### Architecture & Design
**Health: Fair.** Clean `src/game` / `src/editor` / `src/shared` / `src/types` / `src/data` / `src/components` layering with a genuinely typed event-driven core (`GameEvent` 95 out-edges, `EditorEvent` 44, discriminated unions; `SharedEventBus<TEvent extends BaseEvent>` generic with priority, one-shot, history, stats, async queue + per-handler try/catch). `Constants.ts` is a strong single source of truth (`PHYSICS_CONSTANTS`, `GAME_CONFIG`, `EDITOR_CONFIG`, `UI_CONSTANTS`, `ANIMATION_CONSTANTS`, `DEBUG_CONFIG`, all `as const`). Strategy and Template-Method patterns are used correctly (`src/shared/strategies/` for screw placement; `BaseTool` subclasses for the editor; `BaseSystem.onInitialize/onDestroy`). Static export is the correct deployment model.

The execution has four critical defects and a cluster of high-priority issues that compound each other: the global event-bus singleton + `BaseSystem` hard-import make the system effectively untestable (coupling directly to the no-tests critical); perf traps in `StateManager` (deep-clone on every read) and framework-fighting React patterns (`setInterval` polling over an event bus, disabled hooks rule); and the synthetic-event UI coupling. par-mem flagged `BaseSystem::executeIfActive`, `Shape`, and `Screw` as high-betweenness articulation points — the oversized files are where coupling concentrates.

### Security Assessment
**Health: Strong** (for a client-side static game with no auth and no sensitive data). Pure client-side `output: 'export'` with **no backend, no API routes, zero network calls** (zero `fetch`/`XMLHttpRequest`/`WebSocket`), and **no secrets** — eliminating entire OWASP server-side classes. No dangerous DOM sinks in app code (no `dangerouslySetInnerHTML`, no `eval`/`new Function`/`document.write`); React escapes output. Strong input validation on the shape-import attack surface (`FileManager.loadFile` → `ShapeValidator.validateFromJson` → `JsonUtils.validateShapeJson` with enum allowlists + 1 MB cap). Safe file export (`Blob` + `URL.createObjectURL` + `revokeObjectURL`). Debug logging fully gated behind `DEBUG_CONFIG` (defaults off). CI permissions least-privilege. `Math.random` only for game logic.

The notable gaps are defense-in-depth (no CSP) and build-chain `npm audit` CVEs (build-time only, none ship to the client). Highest risk area: absence of CSP — not exploitable today given the current code, but the gap to close if any HTML-injection sink is ever introduced.

### Code Quality
**Health: Fair.** Solid runtime hygiene: `SharedEventBus` has loop detection with stack traces, async queue with cooperative yielding, and per-handler error isolation (a bad handler cannot break the bus); `GameLoop` is textbook correct (fixed timestep + accumulator, spiral-of-death guard `maxFrameTime = 1000/30`, proper `cancelAnimationFrame` cleanup); resource cleanup is consistent (19 `addEventListener` / 19 `removeEventListener`; every `GameCanvas.tsx` `useEffect` returns a cleanup); Matter.js body creation is isolated in `PhysicsBodyFactory` with no per-frame `new Map()`/`new Set()` in renderers; debug logging follows the right pattern (578 `console.log`s almost all `DEBUG_CONFIG`-gated, with a proper `DebugLogger`). **Zero TODO/FIXME/HACK markers.** Lint state: 0 errors, 4 warnings (all the dead `playArea*` vars).

The combination of zero tests, 15 Critical-complexity functions (mostly switch-on-type), 23+ oversized files, and a God-component `PropertyPanel` means changes carry real regression risk — and the type-safety holes (`as unknown as`, file-level `any` disables in the highest-centrality utilities) mean some classes of error can't be caught at compile time.

### Documentation Review
**Health: Fair.** End-user gameplay docs (README) and shared-utility JSDoc are good; `StateManager<T>` and `SharedEventBus<TEvent>` carry model JSDoc (including a full `@example` on `StateManager`). The architecture/event-flow docs are unusually thorough in *structure* — mermaid system diagrams, sequence diagrams for every critical flow, emitter/subscriber matrices — and `find_broken_doc_links` returns zero. `editor_event_flows.md` correctly states 44 editor events.

The core problem is **technical docs that systematically disagree with the code on measurable facts**: event counts (97, not 120+/96), `ShapeType` count (8, not ~13), burst-effect particle counts and config defaults, shake duration, a `ShapeManager` class that doesn't exist, and a migration example (`emitError`) that doesn't compile. Plus missing LICENSE/CHANGELOG/CONTRIBUTING, no deployment doc, and ~1–3% JSDoc on core game systems. Fixing the numbers and adding the LICENSE moves the project from Fair to Good.

---

## Remediation Roadmap

### Immediate Actions (Before Next Deployment)
1. **[ARC-003]** EditorCanvas theme-toggle fix — one-line `}, [theme]);` → `}, []);`. Currently destroys the editor on every dark-mode toggle (user-losing bug).
2. **[ARC-001]** Delete `pnpm-lock.yaml` + `pnpm-workspace.yaml`; commit to npm.
3. **[DOC-002]** Add MIT `LICENSE` + `"license": "MIT"` in `package.json`.
4. **[QA-002]** `Layer.ts` `require()` → top-level `import { Body }`.
5. **[ARC-011]** Add `Makefile` + `typecheck`/`fmt`/`test` scripts + `checkall` (unlocks tests + CI).

### Short-term (Next 1–2 Sprints)
1. **[ARC-002]** Replace synthetic `KeyboardEvent` dispatch with direct `GameManager` methods.
2. **[ARC-006]** Inject `EventBus` via `SystemCoordinator`; remove the module singleton hard-import.
3. **[QA-001]** Stand up Vitest; characterize the pure utils first (`CollisionUtils`, `ShapeValidator`, `StateManager`, `SharedEventBus`).
4. **[DOC-001, 004, 005, 006, 007, 011]** Documentation accuracy sweep (counts, particles, defaults, shake, `ShapeManager`→`LayerManager`, shape types).
5. **[SEC-001, SEC-002]** Add CSP meta tag; `npm audit fix` (isolated commit).
6. **[ARC-010]** Console discipline: add `no-console` eslint rule; route through `DebugLogger`.

### Long-term (Backlog)
1. **[QA-003]** Convert switch-on-type hotspots to strategy registries (after tests exist).
2. **[QA-004]** Fix `ShapeDefinition` typing, then split `PropertyPanel` per category.
3. **[ARC-009]** `useSyncExternalStore` migration; replace `setInterval` polls; re-enable `react-hooks/set-state-in-effect`.
4. **[ARC-008]** `StateManager` clone perf (`structuredClone` / frozen views).
5. **[ARC-007]** Remove `executeIfActive` once the dispatcher owns liveness.
6. **[DOC-010]** JSDoc coverage on core game systems (after API names settle).

---

## Positive Highlights

1. **Clean layered structure** — `game` / `editor` / `shared` / `types` / `data` / `components` separate concerns at the directory level; the game↔editor boundary is clean (they communicate only through `shared`).
2. **Genuine typed event-driven core** — `SharedEventBus<TEvent extends BaseEvent>` with discriminated-union events, priority-ordered handlers, one-shot subscriptions, history buffer, loop detection with stack traces, an async queue with cooperative yielding, and per-handler try/catch + async `.catch()` chaining — a bad handler cannot break the bus.
3. **Fail-closed `StateManager<T>`** — transition rules reject undefined updates so invalid states can't occur; the design contract is sound even though the implementation has bugs (ARC-019/020).
4. **`Constants.ts` single-source-of-truth discipline** — `PHYSICS_CONSTANTS`, `GAME_CONFIG`, `EDITOR_CONFIG`, `UI_CONSTANTS`, `ANIMATION_CONSTANTS`, `DEBUG_CONFIG`, all `as const` and well-namespaced.
5. **Correct Strategy and Template-Method patterns** — `src/shared/strategies/` for screw placement; `BaseTool` subclasses for the editor; `BaseSystem.onInitialize/onDestroy` lifecycle.
6. **Textbook-correct `GameLoop`** — fixed timestep with accumulator, spiral-of-death protection, and proper `cancelAnimationFrame` cleanup; resource cleanup hygiene is consistent throughout (`add`/`removeEventListener` balanced, every effect returns a cleanup).
7. **Excellent security baseline for a client-side game** — zero secrets, zero network calls, no dangerous DOM sinks, and strong allowlist+size-cap validation on the user-imported shape/level JSON attack surface.
8. **Zero TODO/FIXME/HACK cruft** and debug logging consistently gated behind `DEBUG_CONFIG` flags with a real `DebugLogger` abstraction — the project hasn't accumulated the usual entropy.

---

## Audit Confidence

| Area | Files Reviewed | Confidence |
|------|---------------|-----------|
| Architecture | ~35 (entry points, core systems, manifests, config) | High |
| Security | ~15 (source + manifests + lockfile + CI) | High |
| Code Quality | ~30 (complexity/hotspot analytics + largest files + lint config) | High |
| Documentation | ~12 docs + sampled source for accuracy | High |

*par-mem index note: the structural graph was indexed (3,766 symbols) but the embedding stage failed with a `usearch` error, so `find_code` ran BM25-only; agents compensated with `find_symbol`/`list_symbols`/graph analytics and Grep. All findings are grounded in cited source locations.*

---

## Remediation Plan

> Generated by this audit and consumed directly by `/fix-audit`. Pre-computes phase assignments and file conflicts so the fix orchestrator proceeds without re-analyzing the codebase.

### Phase Assignments

#### Phase 1 — Critical Security (Sequential, Blocking)
*No critical security issues were found. Execution begins at Phase 2.*

#### Phase 2 — Critical/Blocking Architecture (Sequential, Blocking)
| ID | Title | File(s) | Severity | Blocks |
|----|-------|---------|----------|--------|
| ARC-001 | Consolidate to single package manager (remove pnpm lockfiles) | `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml` | Critical | all dep changes, SEC-002 |
| ARC-011 | Add Makefile + `typecheck`/`fmt`/`test`/`checkall` scripts | `Makefile`, `package.json` | High | QA-001, ARC-012 |
| ARC-003 | Fix EditorCanvas theme-toggle (mount-once effect) | `src/app/editor/components/EditorCanvas.tsx` | Critical | EditorCanvas work |
| ARC-002 | Replace synthetic `KeyboardEvent` with direct GameManager methods | `src/components/game/GameCanvas.tsx`, `src/game/core/GameManager.ts` | Critical | ARC-022, GameCanvas QA |
| ARC-006 | Inject EventBus via SystemCoordinator (remove singleton hard-import) | `src/game/events/EventBus.ts`, `src/game/core/BaseSystem.ts`, `src/game/core/SystemCoordinator.ts` | High | QA-001 (system tests) |

#### Phase 3 — Parallel Execution
**3a — Security (remaining)**
| ID | Title | File(s) | Severity |
|----|-------|---------|----------|
| SEC-001 | Add CSP + referrer meta; review headers | `next.config.ts`, `src/app/layout.tsx` | Medium |
| SEC-002 | `npm audit fix` (isolated commit) | `package.json`, `package-lock.json` | Medium |
| SEC-003 | Debug panel `.innerHTML` → `textContent` | `src/shared/events/EventDebugger.ts` | Low |
| SEC-004 | Route localStorage parse through JsonUtils | `src/game/core/managers/SaveLoadManager.ts` | Low |
| SEC-005 | Dev server localhost; remove committed LAN IP | `package.json`, `next.config.ts` | Low |
| SEC-006 | Pin GitHub Actions to SHA/exact tag | `.github/workflows/deploy-pages.yml` | Low |

**3b — Architecture (remaining)**
| ID | Title | File(s) | Severity |
|----|-------|---------|----------|
| ARC-004 | Move loop-key extraction to overridable strategy | `src/shared/events/SharedEventBus.ts` | High |
| ARC-005 | Drop async/source on `EditorEventBus.emit` (Liskov) | `src/editor/core/EditorEventBus.ts` | High |
| ARC-007 | Remove `executeIfActive`; centralize liveness at dispatcher | `src/game/core/BaseSystem.ts`, `SystemCoordinator.ts` | High |
| ARC-008 | `StateManager` clone perf (`structuredClone`/frozen view) | `src/shared/utils/StateManager.ts` | High |
| ARC-009 | `useSyncExternalStore` migration; re-enable hooks rule | `src/components/game/GameCanvas.tsx`, `eslint.config.mjs` | High |
| ARC-010 | Console discipline + `no-console` eslint rule | `eslint.config.mjs` (repo-wide) | High |
| ARC-012 | Add CI verification workflow (`make checkall`) | `.github/workflows/ci.yml` (new) | High |
| ARC-013 | Rename duplicate `CanvasUtils` modules | `src/shared/utils/CanvasUtils.ts`, `src/shared/rendering/core/CanvasUtils.ts` | Medium |
| ARC-014 | Dedupe `Vector2` | `src/types/game.ts`, `src/shared/validation/ParameterValidator.ts` | Medium |
| ARC-015 | Consolidate `deepClone` | `src/shared/utils/StateManager.ts`, `src/shared/validation/TypeUtils.ts` | Medium |
| ARC-016 | Pick one SystemCoordinator access style | `src/game/core/SystemCoordinator.ts` | Medium |
| ARC-017 | Extract InputManager + ScrewPicker from GameManager | `src/game/core/GameManager.ts` | Medium |
| ARC-018 | Fix/drop `updateCanvasSize` params | `src/game/core/GameManager.ts` | Medium |
| ARC-019 | Fix `StateManager.reset()` oldValue diff | `src/shared/utils/StateManager.ts` | Medium |
| ARC-020 | Return `dispose` from `StateManager.derive()` | `src/shared/utils/StateManager.ts` | Medium |
| ARC-021 | Promote inline styles to tokens/Tailwind | `src/components/game/GameCanvas.tsx`, `EditorCanvas.tsx`, `PropertyPanel.tsx` | Medium |
| ARC-022 | Single source of truth for start-screen | `src/components/game/GameCanvas.tsx` | Medium |
| ARC-023 | Type generics; remove file-level `any` disables | `src/shared/utils/*` (5 files) | Medium |
| ARC-024 | Centralize/track timers (TimerRegistry) | repo-wide | Medium |
| ARC-025 | Remove dead `basePath` ternary | `next.config.ts` | Low |
| ARC-026 | Move/delete stray root files | `t~`, `count_console_logs.py` | Low |
| ARC-027 | Fix `NodeJS.Timeout` type | `src/shared/events/SharedEventBus.ts` | Low |
| ARC-028 | Dedupe AGENTS.md vs CLAUDE.md | `AGENTS.md` | Low |
| ARC-029 | Disable `allowJs` | `tsconfig.json` | Low |

**3c — Code Quality (all)**
| ID | Title | File(s) | Severity |
|----|-------|---------|----------|
| QA-001 | Add Vitest suite (pure utils first) | `package.json`, `vitest.config.*`, new `*.test.ts` | Critical |
| QA-002 | `require()` → top-level import | `src/game/entities/Layer.ts` | Critical |
| QA-003 | Strategy-registry refactors for complexity hotspots | `ShapeFactory.ts`, `CollisionUtils.ts`, `Shape.ts`, `ShapeRenderer.ts`, `ScrewEventHandler.ts`, `ScrewManager.ts`, `PropertyManager.ts`, `ShapeValidator.ts`, `ScrewPhysicsService.ts`, `ScrewTransferService.ts`, `ButtonStyles.ts`, `ShapeEditorManager.ts` | High |
| QA-004 | Fix `ShapeDefinition` typing; split PropertyPanel | `src/app/editor/components/PropertyPanel.tsx` | High |
| QA-005 | Remove file-level `no-explicit-any` disables | `CollectionUtils.ts`, `ThrottleUtils.ts`, `ValidationUtils.ts` (+ ARC-023 set) | High |
| QA-006 | Split oversized manager files | `LayerManager.ts`, `ScrewManager.ts`, `GeometryRenderer.ts`, `ContainerManager.ts`, `ShapeFactory.ts`, `GameRenderManager.ts`, `GameCanvas.tsx` | Medium |
| QA-007 | Fix `as unknown as` native-Event casts | `src/app/editor/components/PlaygroundArea.tsx`, `ScrewManager.ts`, `PropertyManager.ts` | Medium |
| QA-008 | `Layer` constructor → config object | `src/game/entities/Layer.ts` | Medium |
| QA-009 | Delete dead `playArea*` variables | `src/game/systems/ShapeFactory.ts` | Low |

**3d — Documentation (all)**
| ID | Title | File(s) | Severity |
|----|-------|---------|----------|
| DOC-001 | Correct event counts (97 game / 44 editor) | `README.md`, `CLAUDE.md`, `AGENTS.md`, `docs/game_architecture.md`, `docs/game_event_flows.md`, `docs/event-emission-migration-guide.md` | Critical |
| DOC-002 | Add MIT LICENSE + `package.json` field | `LICENSE`, `package.json` | Critical |
| DOC-003 | Fix migration guide `emitError` → `emitPhysicsError` | `docs/event-emission-migration-guide.md` | Critical |
| DOC-004 | Standardize burst particle counts (25/50) | `docs/game_architecture.md`, `docs/game_event_flows.md` | High |
| DOC-005 | Regenerate BurstEffectConfig defaults; fix stale comment | `docs/game_architecture.md`, `src/shared/rendering/components/LevelCompletionBurstEffect.ts` | High |
| DOC-006 | Shake duration 400ms → 300ms | `docs/game_architecture.md` | High |
| DOC-007 | Replace `ShapeManager` with `LayerManager` in diagrams | `docs/game_event_flows.md` | High |
| DOC-008 | Add Deployment section | `README.md`, `next.config.ts` | High |
| DOC-009 | Add CHANGELOG / CONTRIBUTING (+ CoC) | `CHANGELOG.md`, `CONTRIBUTING.md` (new) | High |
| DOC-010 | JSDoc on core game systems | `GameManager.ts`, `GameStateCore.ts`, `ScrewManager.ts`, `LayerManager.ts` | High |
| DOC-011 | Correct ShapeType count (8 + `sides`) | `README.md`, `docs/game_architecture.md` | Medium |
| DOC-012 | Drop false Prettier claim | `docs/game_architecture.md` | Medium |
| DOC-013 | Mermaid `parameter` → `participant` | `docs/editor_event_flows.md` | Medium |
| DOC-014 | Replace `\x05` encoding artifacts | `docs/editor_event_flows.md` | Medium |
| DOC-015 | Remove stale "Recent Architecture Updates" | `CLAUDE.md` | Medium |
| DOC-016…025 | README polish (badges, prereqs, scratch dirs, headings, MatterJs note, style-guide application) | `README.md`, `docs/*` | Low |

### File Conflict Map
Files touched by issues in multiple domains — fix agents must read current file state before editing.

| File | Domains | Issues | Risk |
|------|---------|--------|------|
| `package.json` | Architecture + Security + Code Quality + Documentation | ARC-001, ARC-011, SEC-002, SEC-005, DOC-002, QA-001 | ⚠️⚠️ Highest — 4 domains; sequence edits (lockfile/license first) |
| `next.config.ts` | Architecture + Security + Documentation | ARC-025, SEC-001, SEC-005, DOC-008 | ⚠️⚠️ Read before edit |
| `.github/workflows/deploy-pages.yml` | Architecture + Security + Documentation | ARC-012, SEC-006, DOC-008 | ⚠️⚠️ Read before edit |
| `eslint.config.mjs` | Architecture + Code Quality | ARC-009, ARC-010, QA-005 | ⚠️ Read before edit |
| `src/shared/utils/StateManager.ts` | Architecture + Code Quality | ARC-008, ARC-019, ARC-020, ARC-023, QA-005 | ⚠️ Read before edit |
| `src/game/systems/ScrewManager.ts` | Architecture + Code Quality + Documentation | QA-003, QA-006, ARC-017(?), DOC-010 | ⚠️⚠️ Read before edit |
| `src/game/systems/LayerManager.ts` | Architecture + Code Quality + Documentation | QA-006, DOC-007, DOC-010 | ⚠️⚠️ Read before edit |
| `src/app/editor/components/PropertyPanel.tsx` | Architecture + Code Quality | QA-004, ARC-021 | ⚠️ Read before edit |
| `src/components/game/GameCanvas.tsx` | Architecture + Code Quality | ARC-002, ARC-022, ARC-021, QA-006 | ⚠️⚠️ Read before edit (ARC-002 is sequential P2) |
| `src/game/core/GameManager.ts` | Architecture + Documentation | ARC-002, ARC-017, ARC-018, DOC-010 | ⚠️ Read before edit |
| `src/game/events/EventTypes.ts` | Architecture + Documentation | ARC-024(size), DOC-001(source of truth) | ⚠️ Read before edit |
| `src/types/game.ts` | Architecture + Documentation | ARC-014, DOC-011 | ⚠️ Read before edit |
| `Makefile` (new) | Architecture + Documentation | ARC-011, DOC-009(scripts) | ⚠️ Coordinate (single creation) |
| `AGENTS.md` | Architecture + Documentation | ARC-028, DOC-001 | ⚠️ Read before edit |
| `t~` | Architecture + Documentation | ARC-026, DOC-018 | Same delete — coordinate |

### Blocking Relationships
- **ARC-001 → ARC-006, SEC-002, any dependency change** — must commit to one package manager before touching deps.
- **ARC-011 → QA-001, ARC-012** — the Makefile/scripts must exist before the test suite or CI gate.
- **ARC-006 → QA-001 (system tests)** — inject the bus before unit-testing game/editor systems. (Pure-utility tests can start in 3c immediately.)
- **ARC-002 → ARC-022, GameCanvas QA** — replace the synthetic-event pattern before other `GameCanvas.tsx` edits (both touch `handleRestart`/`handleStart`).
- **ARC-003 → EditorCanvas effect work** — fix the mount-once dep array before any other `EditorCanvas.tsx` effect change.
- **ARC-013 → any `src/shared` import/barrel work** — resolve the `CanvasUtils` name collision first to avoid touching the same imports twice.
- **QA-001 → QA-003, QA-004, QA-006** — characterization tests must exist before refactoring complexity hotspots, splitting PropertyPanel, or splitting manager files.
- **DOC-001 → DOC-010** — settle event names/counts before writing JSDoc against the API.
- **ARC-025 → DOC-008** — the deployment doc should reflect the resolved `basePath` config.
- **DOC-005 ↔ `LevelCompletionBurstEffect.ts:42` comment** — fix the defaults table and the stale "2.5 seconds" code comment together.
- **SEC-002** — do `npm audit fix` in its own commit so lockfile churn doesn't entangle other work.

### Dependency Diagram

```mermaid
graph TD
    P1["Phase 1: Critical Security<br/>(none)"]
    P2["Phase 2: Critical/Blocking Architecture"]
    P3a["Phase 3a: Security (remaining)"]
    P3b["Phase 3b: Architecture (remaining)"]
    P3c["Phase 3c: Code Quality (all)"]
    P3d["Phase 3d: Documentation (all)"]
    P4["Phase 4: Verification (make checkall)"]

    P1 --> P2
    P2 --> P3a & P3b & P3c & P3d
    P3a & P3b & P3c & P3d --> P4

    ARC001["ARC-001 lockfiles"] -->|blocks| SEC002["SEC-002 npm audit"]
    ARC011["ARC-011 Makefile/scripts"] -->|blocks| QA001["QA-001 tests"]
    ARC011 -->|blocks| ARC012["ARC-012 CI gate"]
    ARC006["ARC-006 DI/EventBus"] -->|blocks sys-tests| QA001
    ARC002["ARC-002 synthetic events"] -->|blocks| ARC022["ARC-022 start-screen SoT"]
    QA001 -->|blocks refactor| QA003["QA-003 complexity"]
    QA001 -->|blocks| QA004["QA-004 PropertyPanel"]
    ARC025["ARC-025 basePath"] -->|blocks| DOC008["DOC-008 deploy doc"]
    DOC001["DOC-001 event counts"] -->|blocks| DOC010["DOC-010 JSDoc"]
```
