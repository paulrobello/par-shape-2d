# Audit Remediation Report

> **Project**: par-shape-2d (2D physics puzzle game + shape editor)
> **Audit Date**: 2026-07-15 · **Remediation Date**: 2026-07-15
> **Severity Filter**: all · **Branch**: `fix/audit-remediation` (base `a361369`)
> **Final gate**: `make checkall` ✅ (lint 0/0, typecheck clean, **86/86 tests**, build success)

## Commits (19)
**Initial + extended pass (12):** `f86ce18` Phase 2 · `cd0ee12` Phase 3 + config · `8d5ef2f` SEC-002 · `8330264` report · `8eff2b8` ARC-006 · `222a9e7` ARC-013 · `5b70c63` Wave 3 (ARC-017/QA-008/ARC-023+QA-005/DOC-010) · `7724f3f` ARC-024 · `d3b3916` ARC-010 · `bb9c775`/`9b98df4` report + CSP followup.
**Tier-D execution pass (7):** `d737b1b` ARC-007 (remove executeIfActive) · `718aeed` ARC-009/022 (useSyncExternalStore + start-screen SoT) · `7bac0e0` ARC-021 (GameCanvas color palette) · `b980693` fix restart level-regen · `5e305ce` deterministic per-level generation · `485cbb5` report update · `fccf47c` QA-006 (LayerScrewReadinessTracker extraction) · `20b25a0` QA-003 (ButtonStyles strategy registry).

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
| Tier-D — QA-003 strategy registries | ◑ partial | QA-003 (ButtonStyles.getButtonClasses done, cc 34→~8; 14 hotspots remain) |
| Restart level-regen bug | ✅ | pre-existing; fixed + made deterministic |
| SEC-002 npm audit | ◑ partial | 3/5 vulns fixed (2 blocked on next release) |

**Overall: 64 of 69 issues fully resolved** (ARC-007 + ARC-022 closed this pass). In progress/partial: QA-006 (1 collaborator extracted), QA-003 (1 of 15 hotspots), ARC-009 (core done, rule deferred), ARC-021 (palette done, Tailwind remains). Still fully deferred: QA-004 (`PropertyPanel` split). SEC-002 partial (externally blocked). All gates green; 86 tests.

---

## Resolved in the Tier-D execution pass (this session)

- **[ARC-007]** Removed the `executeIfActive`/`executeIfActiveAsync` ceremony across all 11 `BaseSystem` subclasses (~110 call sites) and deleted both helpers. Redundant given the verified invariant: systems subscribe in `onInitialize` (uninitialized ⇒ no subscriptions) and `destroy()` unsubscribes before marking destroyed (destroyed ⇒ no events), while `SystemCoordinator.update/render` short-circuit the per-frame tick. Public entry points keep a cheap `if (getIsDestroyed()) return;`; event handlers unwrap bare. `initializeCanvas`'s `throw` now propagates instead of being swallowed (audit-flagged bug). Locked by 5 new `BaseSystem.liveness` tests.
- **[ARC-022]** Start screen is now a single source of truth: `showStartScreen = !everStarted`, driven by `useSyncExternalStore`, replacing the 200ms reconciliation poll. `everStarted` **latches** to preserve shipped behavior (overlay shows only before the first start; never reappears on game-over/restart, both of which flip `gameStarted` false).
- **[ARC-009] (core)** New `GameStore` external-store adapter over the coordinator's EventBus; `GameCanvas` UI state (`gameStarted`/`gameOver`/`debugMode`/`everStarted`) derives from it via `useSyncExternalStore`. Removed the 200ms start-screen poll and the keyboard `'d'` read-back (GameManager owns the toggle → `debug:mode:toggled` → store). 8 new store tests. **Deferred:** `react-hooks/set-state-in-effect` rule stays OFF — 4 editor-side violations (PropertyPanel, SimulationControls, ToolPalette, useDarkMode) block re-enabling it project-wide; `GameCanvas` itself is clean. Re-enable after the editor effects migrate (folds into QA-004).
- **[ARC-021] (partial)** Extracted `GameCanvas`'s ~29 inline hex literals into a named `GAME_OVERLAY_COLORS` palette in `ColorTheme.ts` (new `GameOverlayColorScheme`). Zero visual change — value-identical. Did NOT reuse `UIColorScheme` (its slots resolve to the Bootstrap palette, different values). **Deferred:** the broader `style={{}}` → Tailwind migration and the ~20 `PropertyPanel` inline styles.
- **Restart fix + deterministic generation (not audit items; user-directed).** `restart()` previously emitted only `game:started` (re-sets the flag) and never `level:started`, so LayerManager never rebuilt — the button was a no-op (pre-existing since ARC-017). Fixed to regenerate. User then chose **deterministic per-level** generation: a mulberry32 PRNG seeded with the level number is active for the duration of `initializeLevel`, and every generation-path random call (shape type, screw count, positions, colors, screw-position shuffle) routes through it. Level N is now always the same layout across restart and new games. Runtime randomness (physics jitter, fireworks, subscription IDs) is untouched.
- **[QA-006] (partial)** Extracted the screw-readiness tracking responsibility out of `LayerManager` into a new `LayerScrewReadinessTracker` (the audit's suggested collaborator) — owns the 6 bookkeeping fields, independently unit-tested (13 tests). Behavior-preserving (every emission/log/equality verified identical). **Remaining:** LayerManager still mixes layer lifecycle, shape generation, visibility; plus ScrewManager (903), ContainerManager (893), GeometryRenderer (894) splits.
- **[QA-003] (partial)** `ButtonStyles.getButtonClasses` (cc 34) → ~8 via a `BUTTON_VARIANT_CLASSES` / `BUTTON_SIZE_CLASSES` registry (Tailwind-safe: full literal class strings, since JIT only detects literal classes). 14-case characterization test. **Remaining:** 14 hotspots — top `ShapeFactory.generateDimensions` (cc 36), `CollisionUtils.isCircleIntersectingShape` (35), and finishing the `PerimeterStrategy` migration for `Shape.getPerimeterPoints` (30).

---

## Behavioral changes to verify before merge 🔧

Play-tested and confirmed working (2026-07-15): start screen, debug toggle (key `d` + button), restart (replays the identical layout), full level start incl. QA-006 screw-ready flow.

1. **ARC-007** — per-method liveness guards removed; dispatcher + unsubscribe-on-destroy own it. Verified by liveness tests + play-test.
2. **ARC-009/022** — React UI state now derives from the `GameStore` via `useSyncExternalStore`; start screen driven by latching `everStarted`. Verified by store tests + play-test.
3. **ARC-017 (InputManager.detach)** — canvas listeners now actually removed on destroy (previously leaked). Verify re-init/HMR.
4. **ARC-024** — three previously-uncancellable timers now cancelled on destroy.
5. **ARC-006** — event flow through injected buses; verify a full play session.
6. **Deterministic generation** — level layouts are now stable per level number (intentional; revert by seeding with a per-game base if variety is wanted).

---

## Still requires manual intervention (1 deferred + 5 partial)

The genuinely large refactors the audit classified as long-term; they need characterization **and** system tests first:

- **[QA-003] (1/15 done)** `ButtonStyles.getButtonClasses` done. 14 hotspots remain — top: `ShapeFactory.generateDimensions` (cc 36), `CollisionUtils.isCircleIntersectingShape` (35), `Shape.getPerimeterPoints` (30, finish `PerimeterStrategy` migration).
- **[QA-004]** Fix `ShapeDefinition` typing, split the 880-line `PropertyPanel` God component. Large. (Also unblocks the ARC-009 eslint rule re-enable.)
- **[QA-006] (1 collaborator done)** `LayerScrewReadinessTracker` extracted from LayerManager. Remaining: LayerManager's other responsibilities + ScrewManager (903), ContainerManager (893), GeometryRenderer (894).
- **[ARC-009] (partial)** — `react-hooks/set-state-in-effect` re-enable blocked on 4 editor-file violations.
- **[ARC-021] (partial)** — `style={{}}` → Tailwind migration + `PropertyPanel`/editor inline styles.
- **[SEC-002] (partial)** — 2 moderate `next`→`postcss` vulns remain; need next ≥ 16.3.0 (latest stable 16.x is 16.2.10). `--force` downgrades next to 9.x. Build-time-only; re-run `npm audit fix` after the next release.

---

## Verification Results

- **Build**: ✅ `next build` compiles, TS clean, all routes prerendered.
- **Tests**: ✅ 10 files, **86/86** — StateManager 12, SharedEventBus 7 + DI 3, CollisionUtils 10, ShapeValidator 7, **BaseSystem.liveness 5** (ARC-007), **gameStore 8** (ARC-009/022), **SeededRandom 7** (deterministic gen), **LayerScrewReadinessTracker 13** (QA-006), **ButtonStyles 14** (QA-003).
- **Lint**: ✅ **0 errors, 0 warnings** (`no-console` enforced).
- **Type Check**: ✅ `tsc --noEmit` clean.

---

## Next Steps

1. **Merge-readiness**: the behavioral changes above are play-tested; branch `fix/audit-remediation` (19 commits, ~125 files changed) is ready to review/merge — **not pushed** (awaiting confirmation).
2. **Resume Tier-D** (fresh session, per user): QA-003 (14 hotspots left), QA-006 (remaining manager splits), QA-004 (`PropertyPanel`). Pattern that worked: characterization test up front → behavior-preserving extract/registry → verify gate → commit → play-test core-logic changes. QA-004 also unblocks the ARC-009 eslint rule.
3. **Re-run `/audit`** to refresh AUDIT.md against current state.
