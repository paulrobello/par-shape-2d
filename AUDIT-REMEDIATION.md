# Audit Remediation Report

> **Project**: par-shape-2d (2D physics puzzle game + shape editor)
> **Audit Date**: 2026-07-15 · **Remediation Date**: 2026-07-15
> **Severity Filter**: all · **Branch**: `fix/audit-remediation` (base `a361369`)
> **Final gate**: `make checkall` ✅ (lint 0/0, typecheck clean, **180/180 tests**, build success)

## Commits (31 refactor + this doc)
**Initial + extended pass (11):** `f86ce18` Phase 2 · `cd0ee12` Phase 3 + config · `8d5ef2f` SEC-002 · `8330264` report · `8eff2b8` ARC-006 · `222a9e7` ARC-013 · `5b70c63` Wave 3 (ARC-017/QA-008/ARC-023+QA-005/DOC-010) · `7724f3f` ARC-024 · `d3b3916` ARC-010 · `bb9c775`/`9b98df4` report + CSP followup.
**Tier-D execution pass (8):** `d737b1b` ARC-007 (remove executeIfActive) · `718aeed` ARC-009/022 (useSyncExternalStore + start-screen SoT) · `7bac0e0` ARC-021 (GameCanvas color palette) · `b980693` fix restart level-regen · `5e305ce` deterministic per-level generation · `485cbb5` report update · `fccf47c` QA-006 (LayerScrewReadinessTracker extraction) · `20b25a0` QA-003 (ButtonStyles strategy registry).
**QA-003 hotspot pass (3):** `4c7c68a` generateDimensions (cc 36→≤20, category registry) · `65b1b01` getPerimeterPoints (cc 30→≤20, pure fns) · `b711f19` isCircleIntersectingShape (cc 29→16, debug-gate hoist + Set).
**QA-003 hotspot pass 2 (5):** `65aa430` createShape (cc 28→≤20, body-builder registry) · `19298dd` validateStrategySpecificFields (cc 23→≤20, strategy validator registry) · `44ffac5` validateProperty (cc 24→≤20, rule-validator pipeline) · `5e0b9af` validateShapeDefinition (cc 22→≤20, section-merge helper) · `6aa2d8e` handleRemainingScrewCountsRequested (cc 27→≤20, pure RemainingScrewCounter).
**Report updates (5):** `a940658` · `9e84845` · `7fb2984` · `8dfa78e` · this commit (inter-pass status snapshots).

---

## Execution Summary

The remediation ran in three stages: the **initial `/fix-audit` pass** (Phases 1–5), an **extended refactoring pass** (Waves 1–4), and a **Tier-D execution pass** that pulled in the large test-gated refactors the user authorized, now that the Vitest suite (QA-001) and EventBus DI (ARC-006) made them safe.

| Work item | Status | Issues resolved |
|-----------|--------|:---------------:|
| Phase 2 — Critical/Blocking Architecture | ✅ | ARC-001, ARC-011, ARC-003, ARC-002 |
| Phase 3a — Security | ✅ | SEC-001, SEC-003, SEC-004, SEC-006 |
| Phase 3b — Architecture | ✅ | ARC-004/005/008/012/014/015/016/018/019/020/026/027/029 |
| Phase 3c — Code Quality | ✅ | QA-001, QA-002, QA-007, QA-009 |
| Phase 3d — Documentation | ✅ | DOC-001…025, ARC-028 |
| Stage 3-config | ✅ | ARC-025, SEC-005, DOC-002 (field) |
| Wave 1 — ARC-006 EventBus DI | ✅ | ARC-006 |
| Wave 2 — ARC-013 rename | ✅ | ARC-013 |
| Wave 3 — file-local refactors | ✅ | ARC-017, QA-008, ARC-023, QA-005, DOC-010 (full) |
| Wave 3.5 — ARC-024 timers | ✅ | ARC-024 |
| Wave 4 — ARC-010 console | ✅ | ARC-010 |
| Tier-D — ARC-007 executeIfActive removal | ✅ | ARC-007 |
| Tier-D — ARC-009 useSyncExternalStore | ◑ core | ARC-009 (store + poll removal done; rule re-enable deferred — 4 editor violations) |
| Tier-D — ARC-022 start-screen SoT | ✅ | ARC-022 |
| Tier-D — ARC-021 inline styles → tokens | ◑ partial | ARC-021 (GameCanvas color palette done; Tailwind migration + PropertyPanel remain) |
| Tier-D — QA-006 manager split | ◑ partial | QA-006 (LayerScrewReadinessTracker extracted from LayerManager; other managers/responsibilities remain) |
| Tier-D — QA-003 strategy registries | ◑ partial | QA-003 (9 of 15 hotspots done — ButtonStyles, generateDimensions, getPerimeterPoints, isCircleIntersectingShape, createShape, validateStrategySpecificFields, validateProperty, validateShapeDefinition, handleRemainingScrewCountsRequested; all ≤ cc 20; 6 remain) |
| Restart level-regen bug | ✅ | pre-existing; fixed + made deterministic |
| SEC-002 npm audit | ◑ partial | 3/5 vulns fixed (2 blocked on next release) |

**Overall: 64 of 69 issues fully resolved**. In progress/partial: QA-006 (1 collaborator extracted), QA-003 (9 of 15 hotspots done, all ≤ cc 20), ARC-009 (core done, rule deferred), ARC-021 (palette done, Tailwind remains). Still fully deferred: QA-004 (`PropertyPanel` split). SEC-002 partial (externally blocked). All gates green; 180 tests.

---

## Resolved in the Tier-D execution pass

- **[ARC-007]** Removed the `executeIfActive`/`executeIfActiveAsync` ceremony across all 11 `BaseSystem` subclasses (~110 call sites) and deleted both helpers. Redundant given the verified invariant: systems subscribe in `onInitialize` (uninitialized ⇒ no subscriptions) and `destroy()` unsubscribes before marking destroyed (destroyed ⇒ no events), while `SystemCoordinator.update/render` short-circuit the per-frame tick. Public entry points keep a cheap `if (getIsDestroyed()) return;`; event handlers unwrap bare. `initializeCanvas`'s `throw` now propagates instead of being swallowed (audit-flagged bug). Locked by 5 new `BaseSystem.liveness` tests.
- **[ARC-022]** Start screen is now a single source of truth: `showStartScreen = !everStarted`, driven by `useSyncExternalStore`, replacing the 200ms reconciliation poll. `everStarted` **latches** to preserve shipped behavior (overlay shows only before the first start; never reappears on game-over/restart, both of which flip `gameStarted` false).
- **[ARC-009] (core)** New `GameStore` external-store adapter over the coordinator's EventBus; `GameCanvas` UI state (`gameStarted`/`gameOver`/`debugMode`/`everStarted`) derives from it via `useSyncExternalStore`. Removed the 200ms start-screen poll and the keyboard `'d'` read-back (GameManager owns the toggle → `debug:mode:toggled` → store). 8 new store tests. **Deferred:** `react-hooks/set-state-in-effect` rule stays OFF — 4 editor-side violations (PropertyPanel, SimulationControls, ToolPalette, useDarkMode) block re-enabling it project-wide; `GameCanvas` itself is clean. Re-enable after the editor effects migrate (folds into QA-004).
- **[ARC-021] (partial)** Extracted `GameCanvas`'s ~29 inline hex literals into a named `GAME_OVERLAY_COLORS` palette in `ColorTheme.ts` (new `GameOverlayColorScheme`). Zero visual change — value-identical. Did NOT reuse `UIColorScheme` (its slots resolve to the Bootstrap palette, different values). **Deferred:** the broader `style={{}}` → Tailwind migration and the ~20 `PropertyPanel` inline styles.
- **Restart fix + deterministic generation (not audit items; user-directed).** `restart()` previously emitted only `game:started` (re-sets the flag) and never `level:started`, so LayerManager never rebuilt — the button was a no-op (pre-existing since ARC-017). Fixed to regenerate. User then chose **deterministic per-level** generation: a mulberry32 PRNG seeded with the level number is active for the duration of `initializeLevel`, and every generation-path random call (shape type, screw count, positions, colors, screw-position shuffle) routes through it. Level N is now always the same layout across restart and new games. Runtime randomness (physics jitter, fireworks, subscription IDs) is untouched.
- **[QA-006] (partial)** Extracted the screw-readiness tracking responsibility out of `LayerManager` into a new `LayerScrewReadinessTracker` (the audit's suggested collaborator) — owns the 6 bookkeeping fields, independently unit-tested (13 tests). Behavior-preserving (every emission/log/equality verified identical). **Remaining:** LayerManager still mixes layer lifecycle, shape generation, visibility; plus ScrewManager (903), ContainerManager (893), GeometryRenderer (894) splits.
- **[QA-003] (partial)** `ButtonStyles.getButtonClasses` (cc 34) → ~8 via a `BUTTON_VARIANT_CLASSES` / `BUTTON_SIZE_CLASSES` registry (Tailwind-safe: full literal class strings, since JIT only detects literal classes). 14-case characterization test. (The next three hotspots — `generateDimensions`, `getPerimeterPoints`, `isCircleIntersectingShape` — were closed in the QA-003 hotspot pass below; 6 remain.)

---

## Resolved in the QA-003 hotspot pass

Closed the three highest-complexity QA-003 hotspots (the top 3 by cc), each behavior-preserving and pinned by characterization tests:

- **[ShapeFactory.generateDimensions] (cc 36 → ≤20)** Extracted the ~145-line `switch (category)` into a category-keyed `DimensionStrategy` registry in new `src/game/systems/DimensionGenerator.ts` (basic / polygon / path / composite). Randomness is injected via a `DimensionRng` interface so every branch is unit-testable with a deterministic fake; `ShapeFactory` wires the real `randomBetween` + `levelRandom` (preserving the exact RNG each call used, incl. the seeded capsule screw-count path). All debug logs and casts ported verbatim. 16 characterization tests pin every branch.
- **[Shape.getPerimeterPoints] (cc 30 → ≤20)** Moved the per-type math into pure functions in new `src/game/utils/PerimeterPoints.ts` (circle / rectangle / polygon / capsule / vertexPath), each testable without a Matter.js body; the two private helpers (`calculatePerimeterLength`, `getPointAtDistance`) moved with them and were removed from `Shape`. Defaults keep the original `||` semantics (0-aware, not nullish). 12 characterization tests pin exact points.
- **[CollisionUtils.isCircleIntersectingShape] (cc 29 → 16)** Hoisted the debug logging out of the dispatcher (`logScrewCollision` + two block helpers that share one `shouldLogBlocking` check, since it is stateful — one log per click) and replaced the 4-way concave-type `||` with a `CONCAVE_VERTEX_TYPES` Set. **No collision-result path changed** — the same stage runs and the same sub-function executes for every input; only debug-log orchestration and the (equivalent) type-membership check differ.

---

## Resolved in the QA-003 hotspot pass 2

Closed four more complexity hotspots, each behavior-preserving and pinned by a fresh characterization suite. All four are pure-logic extractions (no rendering/physics), so they need no play-test — the build + tests cover them.

- **[ShapeEditorManager.createShape] (cc 28 → ≤20)** Extracted the 5-branch `physics.type` body-building dispatch into pure per-type functions in new `src/editor/utils/EditorShapeBodyBuilder.ts` (circle / polygon / fromVertices path / composite capsule / rectangle); `createShape` now calls `buildEditorShapeBody`. Logic ported verbatim (same `Bodies`/`Body`/`Vertices` calls, defaults, `shapeType` strings, the `@ts-expect-error` fromPath directive, and the poly-decomp init). 13 characterization tests pin each branch + dispatch fallbacks.
- **[ShapeValidator.validateStrategySpecificFields] (cc 23 → ≤20)** Moved the `switch(strategy)` into a strategy-keyed registry of pure validators in new `src/shared/validation/StrategyFieldValidators.ts` (corners / perimeter / grid / capsule / custom); `ShapeValidator` imports and dispatches through it. Verbatim port (same TypeUtils checks, error strings, index reporting, unknown-strategy no-op). 19 tests.
- **[PropertyManager.validateProperty] (cc 24 → ≤20)** Extracted the six sequential checks (required / type / number-range / enum / pattern / custom) into pure functions in new `src/editor/utils/PropertyRuleValidators.ts`, chained with `??` to preserve first-failure semantics; `PropertyValidationRule` moved with them. Verbatim (identical checks, order, error strings). 21 tests.
- **[ShapeValidator.validateShapeDefinition] (cc 22 → ≤20)** Collapsed the six repeated validate-section blocks (dimensions / physics / rendering / screwPlacement / visual / behavior) into one private `mergeValidatedSection` helper (push errors when invalid, apply defaults otherwise; sections without `isValid` only ever apply defaults). Behavior-preserving; pinned by the existing ShapeValidator characterization suite (default application + error collection), all green.
- **[ScrewEventHandler.handleRemainingScrewCountsRequested] (cc 27 → ≤20)** Extracted the three counting phases (same-color container occupancy set, screws-on-shapes, holding-hole screws) into a pure `computeRemainingScrewCounts` over a narrow `EventHandlerState` slice in new `src/game/systems/screw/RemainingScrewCounter.ts`. Handler cc 27 → ~7; the pure function is ~14 (both ≤ 20). Verbatim port — the gated debug logging and the `callback(visibleScrewsByColor, screwsByColor, visibleColors)` dispatch are unchanged and read the same computed values in the same order. 13 characterization tests pin the output across shape / visible-vs-hidden-layer / collected / holding-hole / same-color-container scenarios.

---

## Behavioral changes to verify before merge 🔧

Play-tested and confirmed working (2026-07-15): start screen, debug toggle (key `d` + button), restart (replays the identical layout), full level start incl. QA-006 screw-ready flow.

1. **ARC-007** — per-method liveness guards removed; dispatcher + unsubscribe-on-destroy own it. Verified by liveness tests + play-test.
2. **ARC-009/022** — React UI state now derives from the `GameStore` via `useSyncExternalStore`; start screen driven by latching `everStarted`. Verified by store tests + play-test.
3. **ARC-017 (InputManager.detach)** — canvas listeners now actually removed on destroy (previously leaked). Verify re-init/HMR.
4. **ARC-024** — three previously-uncancellable timers now cancelled on destroy.
5. **ARC-006** — event flow through injected buses; verify a full play session.
6. **Deterministic generation** — level layouts are now stable per level number (intentional; revert by seeding with a per-game base if variety is wanted).
7. **QA-003 — generateDimensions** — shape sizing now routes through the `DimensionGenerator` category registry (injected RNG). Behavior-preserving, pinned by 16 characterization tests. Verify: shapes spawn at expected sizes across rectangle/circle/polygon/capsule.
8. **QA-003 — getPerimeterPoints** — screw-perimeter math moved to pure functions in `PerimeterPoints.ts`; two private helpers left `Shape`. Behavior-preserving, 12 tests. Verify: screws place on shape edges as before (watch capsules + path shapes: arrow/chevron/star/horseshoe).
9. **QA-003 — isCircleIntersectingShape** — collision dispatcher refactored (debug-gate hoist + concave-type `Set`); **no result-path change**. Verify: screw blocking / overlap detection unchanged.
10. **QA-003 hotspot pass 2** (createShape, validateStrategySpecificFields, validateProperty, validateShapeDefinition, handleRemainingScrewCountsRequested) — all five are **pure-logic** extractions (verbatim port into pure functions / a DRY helper), pinned by 66 new characterization tests plus the existing suite. No rendering/physics/event behavior changed; verified by the gate (180/180), no play-test required. The one thing worth an eyeball at merge: the editor shape preview still renders circle/polygon/path/capsule/rectangle bodies at the right size — but the `Bodies`/`Body`/`Vertices` construction calls in `createShape` are byte-identical to before (moved, not changed). `handleRemainingScrewCountsRequested` only recomputes container-planning counts the same way (the callback output and the gated debug logs read identical values in the same order).

---

## Still requires manual intervention (1 deferred + 5 partial)

The genuinely large refactors the audit classified as long-term; they need characterization **and** system tests first:

- **[QA-003] (9/15 done)** ButtonStyles, generateDimensions, getPerimeterPoints, isCircleIntersectingShape, createShape, validateStrategySpecificFields, validateProperty, validateShapeDefinition, handleRemainingScrewCountsRequested all ≤ cc 20. 6 hotspots remain — the hard set: `ScrewManager.handleScrewClicked` (27, behavior-sensitive gameplay pipeline — emit/haptic/physics, high regression risk), `ShapeRenderer.getShapePath` (23, **`Path2D` is NOT available in the `node` vitest env** — needs a jsdom/happy-dom file-scoped env or extract only the testable pure helper (`relativeVertices`) + verify geometry via play-test), `ScrewPhysicsService.updateScrewPositions` (22, physics/stateful). `ScrewPhysicsService.removeConstraintOnly` (20) is at/under threshold. ~2 more not in the top-offender list.
- **[QA-004]** Fix `ShapeDefinition` typing, split the 880-line `PropertyPanel` God component. Large. (Also unblocks the ARC-009 eslint rule re-enable.)
- **[QA-006] (1 collaborator done)** `LayerScrewReadinessTracker` extracted from LayerManager. Remaining: LayerManager's other responsibilities + ScrewManager (903), ContainerManager (893), GeometryRenderer (894).
- **[ARC-009] (partial)** — `react-hooks/set-state-in-effect` re-enable blocked on 4 editor-file violations.
- **[ARC-021] (partial)** — `style={{}}` → Tailwind migration + `PropertyPanel`/editor inline styles.
- **[SEC-002] (partial)** — 2 moderate `next`→`postcss` vulns remain; need next ≥ 16.3.0 (latest stable 16.x is 16.2.10). `--force` downgrades next to 9.x. Build-time-only; re-run `npm audit fix` after the next release.

---

## Verification Results

- **Build**: ✅ `next build` compiles, TS clean, all routes prerendered.
- **Tests**: ✅ 16 files, **180/180** — StateManager 12, SharedEventBus 7 + DI 3, CollisionUtils 10, ShapeValidator 7, BaseSystem.liveness 5 (ARC-007), gameStore 8 (ARC-009/022), SeededRandom 7 (deterministic gen), LayerScrewReadinessTracker 13 (QA-006), ButtonStyles 14 (QA-003), DimensionGenerator 16 (QA-003), PerimeterPoints 12 (QA-003), **EditorShapeBodyBuilder 13** (QA-003), **StrategyFieldValidators 19** (QA-003), **PropertyRuleValidators 21** (QA-003), **RemainingScrewCounter 13** (QA-003).
- **Lint**: ✅ **0 errors, 0 warnings** (`no-console` enforced).
- **Type Check**: ✅ `tsc --noEmit` clean.

---

## Next Steps

1. **Merge-readiness**: the behavioral changes above are play-tested; branch `fix/audit-remediation` (33 commits, 133 files changed) is ready to review/merge — **not pushed** (awaiting confirmation). This session's QA-003 refactor (`handleRemainingScrewCountsRequested`) is behavior-preserving and characterization-test-pinned (pure-logic, no play-test required); add the prior behavioral changes to the merge-time play-test.
2. **Resume Tier-D** (fresh session, per user): QA-003 (6 hotspots left — the easy switch-on-type set is done; the remainder is the hard set). Next, in rough risk order: `ScrewManager.handleScrewClicked` (27 — guard pipeline, behavior-sensitive: emit/haptic/physics, high regression risk, characterize before touching), `ScrewPhysicsService.updateScrewPositions` (22 — inspect first; physics/stateful), `ShapeRenderer.getShapePath` (23 — clean switch-on-type BUT `Path2D` is unavailable in the `node` vitest env, so either add a jsdom/happy-dom file-scoped env or extract only the testable `relativeVertices` helper + verify geometry via play-test). Then QA-006 (remaining manager splits), QA-004 (`PropertyPanel` — also unblocks the ARC-009 eslint rule). Pattern that worked: characterization test up front → behavior-preserving extract/registry → verify gate → commit → play-test core-logic changes.
3. **Re-run `/audit`** to refresh AUDIT.md against current state.
