# Audit Remediation Report

> **Project**: par-shape-2d (2D physics puzzle game + shape editor)
> **Audit Date**: 2026-07-15 · **Remediation Date**: 2026-07-15
> **Severity Filter**: all · **Branch**: `fix/audit-remediation` (base `a361369`)
> **Final gate**: `make checkall` ✅ (lint 0/0, typecheck clean, **278/278 tests**, build success)

## Commits (37 refactor + this doc)
**Initial + extended pass (11):** `f86ce18` Phase 2 · `cd0ee12` Phase 3 + config · `8d5ef2f` SEC-002 · `8330264` report · `8eff2b8` ARC-006 · `222a9e7` ARC-013 · `5b70c63` Wave 3 (ARC-017/QA-008/ARC-023+QA-005/DOC-010) · `7724f3f` ARC-024 · `d3b3916` ARC-010 · `bb9c775`/`9b98df4` report + CSP followup.
**Tier-D execution pass (8):** `d737b1b` ARC-007 (remove executeIfActive) · `718aeed` ARC-009/022 (useSyncExternalStore + start-screen SoT) · `7bac0e0` ARC-021 (GameCanvas color palette) · `b980693` fix restart level-regen · `5e305ce` deterministic per-level generation · `485cbb5` report update · `fccf47c` QA-006 (LayerScrewReadinessTracker extraction) · `20b25a0` QA-003 (ButtonStyles strategy registry).
**QA-003 hotspot pass (3):** `4c7c68a` generateDimensions (cc 36→≤20, category registry) · `65b1b01` getPerimeterPoints (cc 30→≤20, pure fns) · `b711f19` isCircleIntersectingShape (cc 29→16, debug-gate hoist + Set).
**QA-003 hotspot pass 2 (5):** `65aa430` createShape (cc 28→≤20, body-builder registry) · `19298dd` validateStrategySpecificFields (cc 23→≤20, strategy validator registry) · `44ffac5` validateProperty (cc 24→≤20, rule-validator pipeline) · `5e0b9af` validateShapeDefinition (cc 22→≤20, section-merge helper) · `6aa2d8e` handleRemainingScrewCountsRequested (cc 27→≤20, pure RemainingScrewCounter).
**QA-003 hotspot pass 3 (6):** `2a92c61` computeRemainingScrewCounts (cc 21→≤20, per-phase helpers — fixed a regression pass 2 introduced) · `fd1d146` getShapePath (cc 23→≤20, pure `describeShapePath` descriptor + 23 tests) · `601c4c4` renderBodyDebug (cc 22→≤20, per-overlay helpers) · `ef4944a` updateScrewPositions (cc 21→≤20, diagnostic block → helper) · `f8667ca` removeConstraintOnly (cc 21→≤20, post-removal dynamics → helper) · `4923fa5` handlePhysicsBodyAdded (cc 23→≤20, trace + source-filter guard → helpers). **Closes QA-003 for all code outside the QA-004-deferred `PropertyPanel.tsx`.**
**QA-004 PropertyPanel split (5):** `3f07c12` planPropertyChange (handler cc 37→≤2, pure planner + 13 tests) · `915e7da` dimension/screw field descriptors (body cc 37→≤20, +17 tests) · `cc974c5` FormField coercion + shared input style (cc 21→≤20, +8 tests) · `4270f81` extract `FormField` into its own component · `822f103` typed descriptors for all sections, drop the `as unknown as Record<…>` casts. **Resolves QA-004. A full-codebase `complexity` sweep now returns 0 functions over cc 20 everywhere — including `PropertyPanel.tsx`.**
**ARC-009 rule re-enable (1):** `6696de0` migrate 4 editor components (PropertyPanel, SimulationControls, ToolPalette, useDarkMode) to `useSyncExternalStore`, re-enable `react-hooks/set-state-in-effect` at error. **Resolves ARC-009.**
**QA-006 container-slot pass (2):** `f3d49d2` STEP 0 — remove dead `getContainerBySlotIndex` · `49c4bce` extract `ContainerSlotRegistry` (dual container storage + fixed-slot bookkeeping) out of `ContainerManager`.
**QA-006 GeometryRenderer pass (1):** `11a26f2` extract pure `describeRoundedPolygonPath` descriptor, dedupe the two `createRoundedPolygon*` methods into thin replay loops (GeometryRenderer 893 → 680).
**QA-006 ScrewManager STEP 0 pass (1):** `1000509` remove 8 verified-dead ScrewManager methods + the orphaned service methods they called (ScrewManager 901 → 766; cascade ScrewPhysicsService 467 → 397 + ScrewAnimationService 143 → 133; 215 deletions, 0 additions).
**Report updates (6):** `a940658` · `9e84845` · `7fb2984` · `8dfa78e` · `bbddee6` · this commit (inter-pass status snapshots).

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
| Tier-D — ARC-009 useSyncExternalStore | ✅ | ARC-009 (store + poll removal + 4 editor components migrated + rule re-enabled at error) |
| Tier-D — ARC-022 start-screen SoT | ✅ | ARC-022 |
| Tier-D — ARC-021 inline styles → tokens | ◑ partial | ARC-021 (GameCanvas color palette done; Tailwind migration + PropertyPanel remain) |
| Tier-D — QA-006 manager split | ◑ partial | QA-006 (LayerScrewReadinessTracker extracted from LayerManager; ContainerSlotRegistry extracted from ContainerManager; describeRoundedPolygonPath extracted from GeometryRenderer (893→680); ScrewManager STEP 0 done — 8 dead methods + cascade removed, 901→766; LayerManager-residuals / ContainerManager-residuals / ScrewManager structural split remain) |
| Tier-D — QA-003 strategy registries | ✅ | QA-003 (all functions ≤ cc 20; full-codebase `complexity` sweep returns 0 violations) |
| QA-004 — PropertyPanel God component split | ✅ | QA-004 (880→227-line orchestrator + `FormField` extracted; pure descriptors + planner; 0 `as unknown` casts) |
| Restart level-regen bug | ✅ | pre-existing; fixed + made deterministic |
| SEC-002 npm audit | ◑ partial | 3/5 vulns fixed (2 blocked on next release) |

**Overall: 66 of 69 issues fully resolved**. In progress/partial: QA-006 (3 collaborators extracted + ScrewManager STEP 0 dead-code removal), ARC-021 (palette done, Tailwind remains). ARC-009 is now **fully resolved** — all four editor components migrated to `useSyncExternalStore` and `react-hooks/set-state-in-effect` re-enabled at error (lint 0/0). QA-003 is complete (0 cc>20 anywhere). QA-004 is resolved — `PropertyPanel` is now a 227-line orchestrator with `FormField` extracted and all field logic in pure, tested descriptors. SEC-002 partial (externally blocked). All gates green; 278 tests.

---

## Resolved in the Tier-D execution pass

- **[ARC-007]** Removed the `executeIfActive`/`executeIfActiveAsync` ceremony across all 11 `BaseSystem` subclasses (~110 call sites) and deleted both helpers. Redundant given the verified invariant: systems subscribe in `onInitialize` (uninitialized ⇒ no subscriptions) and `destroy()` unsubscribes before marking destroyed (destroyed ⇒ no events), while `SystemCoordinator.update/render` short-circuit the per-frame tick. Public entry points keep a cheap `if (getIsDestroyed()) return;`; event handlers unwrap bare. `initializeCanvas`'s `throw` now propagates instead of being swallowed (audit-flagged bug). Locked by 5 new `BaseSystem.liveness` tests.
- **[ARC-022]** Start screen is now a single source of truth: `showStartScreen = !everStarted`, driven by `useSyncExternalStore`, replacing the 200ms reconciliation poll. `everStarted` **latches** to preserve shipped behavior (overlay shows only before the first start; never reappears on game-over/restart, both of which flip `gameStarted` false).
- **[ARC-009] (core)** New `GameStore` external-store adapter over the coordinator's EventBus; `GameCanvas` UI state (`gameStarted`/`gameOver`/`debugMode`/`everStarted`) derives from it via `useSyncExternalStore`. Removed the 200ms start-screen poll and the keyboard `'d'` read-back (GameManager owns the toggle → `debug:mode:toggled` → store). 8 new store tests. **Deferred at the time:** `react-hooks/set-state-in-effect` rule stayed OFF — 4 editor-side violations (PropertyPanel, SimulationControls, ToolPalette, useDarkMode) blocked re-enabling it project-wide; `GameCanvas` itself was clean. **Since completed** in the ARC-009 rule re-enable pass below (all four migrated to `useSyncExternalStore`, rule now enforced at error).
- **[ARC-021] (partial)** Extracted `GameCanvas`'s ~29 inline hex literals into a named `GAME_OVERLAY_COLORS` palette in `ColorTheme.ts` (new `GameOverlayColorScheme`). Zero visual change — value-identical. Did NOT reuse `UIColorScheme` (its slots resolve to the Bootstrap palette, different values). **Deferred:** the broader `style={{}}` → Tailwind migration and the ~20 `PropertyPanel` inline styles.
- **Restart fix + deterministic generation (not audit items; user-directed).** `restart()` previously emitted only `game:started` (re-sets the flag) and never `level:started`, so LayerManager never rebuilt — the button was a no-op (pre-existing since ARC-017). Fixed to regenerate. User then chose **deterministic per-level** generation: a mulberry32 PRNG seeded with the level number is active for the duration of `initializeLevel`, and every generation-path random call (shape type, screw count, positions, colors, screw-position shuffle) routes through it. Level N is now always the same layout across restart and new games. Runtime randomness (physics jitter, fireworks, subscription IDs) is untouched.
- **[QA-006] (partial)** Extracted the screw-readiness tracking responsibility out of `LayerManager` into a new `LayerScrewReadinessTracker` (the audit's suggested collaborator) — owns the 6 bookkeeping fields, independently unit-tested (13 tests). Behavior-preserving (every emission/log/equality verified identical). **Remaining:** LayerManager still mixes layer lifecycle, shape generation, visibility; plus ScrewManager (903), ContainerManager (893), GeometryRenderer (894) splits.
- **[QA-003] (partial → ✅)** `ButtonStyles.getButtonClasses` (cc 34) → ~8 via a `BUTTON_VARIANT_CLASSES` / `BUTTON_SIZE_CLASSES` registry (Tailwind-safe: full literal class strings, since JIT only detects literal classes). 14-case characterization test. (The next three hotspots — `generateDimensions`, `getPerimeterPoints`, `isCircleIntersectingShape` — were closed in hotspot passes 1–2; the final six were closed in hotspot pass 3. QA-003 is now complete outside `PropertyPanel.tsx`.)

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

## Resolved in the QA-003 hotspot pass 3

Before this pass the report's per-method cc numbers were **stale**: re-measuring with eslint's `complexity` rule (which is *not* in the project's eslint config — the audit enforces cc ≤ 20 externally; `npm run lint` is 0/0 regardless) showed the real remaining set was smaller and different than recorded. Ground truth across `src/`:

- `handleScrewClicked` — reported cc 27 ("highest-risk hotspot"); **actually cc 20, already compliant.** Never a target.
- `computeRemainingScrewCounts` — pass 2 claimed "≤ cc 20"; **actually cc 21, a regression pass 2 introduced** (the extracted pure counter traded a cc-27 handler for a cc-21 function).
- The genuine remaining cc>20 was **6 functions** (all cc 21–23): `getShapePath` (23), `handlePhysicsBodyAdded` (23), `renderBodyDebug` (22), `updateScrewPositions` (21), `removeConstraintOnly` (21), `computeRemainingScrewCounts` (21) — plus **3 anonymous arrows in `PropertyPanel.tsx`** (cc 21/37/37), which belong to the QA-004 God-component split and stay deferred.

All six were closed this pass, each behavior-preserving and gated:

- **[RemainingScrewCounter.computeRemainingScrewCounts] (cc 21 → ≤20)** Split the three inlined counting phases (container occupancy / shape screws / holding-hole screws) into module-private pure helpers sharing one `ScrewCountAccumulators`. The 13 existing characterization tests pin the aggregate output.
- **[ShapeRenderer.getShapePath] (cc 23 → ≤20)** Extracted the per-type dispatch into a pure, unit-testable `describeShapePath(shape) → ShapePathDescriptor` (new `src/shared/rendering/ShapePathDescriptor.ts`) that captures the geometry decision, the origin-relative vertex math, and the corner radii (12 polygon family / 8 custom ≥3-vertex) **without touching `Path2D`** (unavailable in the `node` vitest env). `getShapePath` now delegates to the descriptor + a thin `buildShapePath2D` whose Path2D calls are byte-identical to the original. 23 new characterization tests.
- **[DebugRenderer.renderBodyDebug] (cc 22 → ≤20)** Six independent `if(showX)` overlay blocks (bounds / center-of-mass / velocity / angle / axes / labels) → one private helper each; the method is now a plain toggle-dispatch. Debug-only rendering.
- **[ScrewPhysicsService.updateScrewPositions] (cc 21 → ≤20)** Moved the trailing diagnostic-only single-screw-composite logging block verbatim into `logSingleScrewCompositeBodies()`. No positioning result-path change.
- **[ScrewPhysicsService.removeConstraintOnly] (cc 21 → ≤20)** Moved the self-contained post-removal shape-dynamics block (0 screws → fully dynamic, 1 → partially dynamic + re-anchor, else static; with its 7 gated log calls whose `&&` chains drove the cc) verbatim into `applyPostRemovalDynamics(shape, screw, screwId)`.
- **[ScrewEventHandler.handlePhysicsBodyAdded] (cc 23 → ≤20)** Split the source-filter guard into `shouldProcessBody(event)` and the gated trace-logging block into `logPhysicsBodyAddedTrace(event)` (whose `willProcess` field now reads the predicate). Gameplay path unchanged; `shape` narrowed via `!` since the guard moved into a predicate.

After this pass, a full-codebase `complexity` sweep returns **0 functions over cc 20 outside `PropertyPanel.tsx`**. QA-003 is complete except for the three arrows owned by QA-004.

---

## Resolved in the QA-004 pass

Split the 880-line `PropertyPanel` God component and fixed the typing smell, closing the **last 3 cc>20 functions** in the codebase. Each step behavior-preserving and pinned by characterization tests (pure-logic extractions verified by the gate; the editor itself deserves a merge-time play-test — see item 12). The vitest setup is pure-utility/node-only (no RTL/jsdom), so the QA-003 pattern applied: extract the logic driving each arrow into pure functions, leave the component a thin shell.

- **[handlePropertyChange] (cc 37 → ≤2)** Extracted the dimension-type-sync decision logic — collapse random ranges to their average on →`fixed`, expand fixed scalars to min/max on →`random`, rewrite fixed-mode `.min`/`.max` edits to the base path, and the plain fall-through — into a pure `planPropertyChange(path, value, dimensions)` planner in new `src/app/editor/utils/propertyChangePlanner.ts` that returns the ordered list of `{path, value}` emits. The handler is now a ~10-line emitter. Verbatim port (same averaging/rounding/clamp math, same emit order radius→width→height→scale, same `.includes('.min'|'.max')` guard and `$`-anchored rewrite, reads live editor state as before). 13 characterization tests.
- **[PropertyPanel render body] (cc 37 → ≤20)** The Dimensions (fixed-vs-random across width/height/radius/scale) and Screw Placement (per-strategy) conditional JSX moved into pure descriptor functions in new `src/app/editor/utils/propertyFieldDescriptors.ts` — `describeDimensionFields` (config-driven `DIMENSION_FIELDS` table) and `describeScrewPlacementFields` (`SCREW_STRATEGY_FIELDS` registry). The component maps descriptors → `<FormField>`; `getNestedValue` moved out with them. 17 tests.
- **[FormField] (cc 21 → ≤20)** Value coercion moved into pure `coerceFieldValue`; the duplicated select/text-input style object (whose `error`/`disabled` ternaries drove most of the cc) into `buildInputBoxStyle(theme, error, disabled, cursor)` (new `src/app/editor/utils/formFieldUtils.ts`). 8 tests.
- **[God-component split]** `FormField` extracted into its own `src/app/editor/components/FormField.tsx` (100 lines). `PropertyPanel` is now a 227-line orchestrator (880 → 227, −74%): state, handlers, and section/field rendering via a shared `renderFields` helper.
- **[ShapeDefinition typing]** Added `describeBasicFields`/`Physics`/`Rendering`/`Visual`/`Behavior` so every section maps a typed descriptor list. Replaced each `getNestedValue(currentShape as unknown as Record<string, unknown>, 'physics.type')` cast with direct typed property access inside the descriptors — **0 `as unknown` casts remain** in `PropertyPanel`. The `ShapeDefinition` union type itself was not restructured (that would ripple into ShapeFactory/ShapeValidator/serialization); typed accessor descriptors were the pragmatic fix. 5 more tests.

After this pass, a full-codebase `complexity` sweep returns **0 functions over cc 20 anywhere in `src/`** — including `PropertyPanel.tsx`. QA-003 and QA-004 are both complete.

---

## Resolved in the ARC-009 rule re-enable pass

Closed the last partial on ARC-009 by re-enabling `react-hooks/set-state-in-effect` (eslint-plugin-react-hooks v7) at **error** and migrating the four editor-side violations to `useSyncExternalStore` — the same pattern ARC-009/ARC-022 already used for the game UI. The rule had been OFF solely because of these four files; it is now enforced. All four are behavior-preserving (the same store values drive the same UI); only the React data-binding mechanism changed.

- **[useDarkMode]** Replaced the read-in-`useEffect` + `setIsDarkMode(mediaQuery.matches)` with `useSyncExternalStore` over the `prefers-color-scheme` media query (primitive boolean snapshot; `getServerSnapshot` returns `false`). Eliminates the effect entirely.
- **[PropertyPanel]** `currentShape` now derives from `editorState` via `useSyncExternalStore` (subscribe = `onStateChange`, snapshot = `getCurrentShape()`). `getCurrentShape()` returns a stable reference that only changes when a property edit deep-clones the shape, so non-shape state changes (e.g. toggling simulation) no longer re-render the panel. Replaces the subscribe + `setCurrentShape` initial-sync that QA-004 deliberately preserved. QA-004's planner / field descriptors / `FormField` / `renderSection` are untouched.
- **[SimulationControls]** `simulationRunning` / `debugMode` / `hasShape` are three `useSyncExternalStore` reads of boolean slices (subscribe = `onStateChange`). `isPaused` stays local — it is set only from button handlers, never read from the store. `EditorState.getState()` returns a fresh object each call, so it is read for a primitive and discarded; it is never used as a snapshot object.
- **[ToolPalette]** `tools` is read once via a lazy `useState(() => getToolConfigs())` initializer (the tool registry is static after editor setup, and the prior code only read it on mount; `getToolConfigs()` returns a fresh array each call so it cannot be a snapshot). `activeTool` derives via `useSyncExternalStore` on the `editor:tool:selected` signal (string primitive).

Snapshot stability was the crux and was verified per store: every bound slice is either a primitive (`Object.is`-safe) or a stable object reference. The rule was confirmed genuinely live at severity `error` by linting a throwaway probe containing a deliberate `setState`-in-effect (it was flagged as `react-hooks/set-state-in-effect`), then removing the probe. Gate: lint **0/0** with the rule at error, typecheck clean, build ok, **246/246** tests.

---

## Resolved in the QA-006 container-slot pass

Advanced QA-006 by a **second** collaborator extraction, mirroring the `LayerScrewReadinessTracker` precedent. `ContainerManager` (838 lines) kept a dual representation of its containers — an insertion-order `containers[]` list *and* a position `containerSlots[]` array — smeared across ~6 methods with an *implicit* keep-in-sync invariant. That bookkeeping is now centralized in a new `ContainerSlotRegistry`, leaving the manager to its actual job (planning wiring, transfer handling, fade animation, level-completion burst FX).

- **[ContainerSlotRegistry]** Pure data structure (no Matter.js / canvas / events / timers) owning both views: `all()` (insertion order), `inSlotOrder()` (slot order = visual render order), `atSlot` / `slotIndexOf` / `findVacantSlot` / `findPreferredVacantSlot(prefs, used)` / `place` / `remove` / `clear` / `forEachSlot`. The preferred-slot logic carries a `usedPreferred` set so a replacement batch never claims the same preferred slot twice. `MAX_SLOTS` constant lives here. 20 characterization tests.
- **[ContainerManager]** Every storage site delegates: `applyContainerPlan` (clear-existing + conservative add), `createReplacementContainersWithFadeIn`, `handleContainerFilled` removal timer, `getContainers`, `findAvailableContainer`, `getAvailableHolesByColor`, `updateContainerAnimations`, `checkForLastContainerRemoval`, `repositionAllContainers`, teardown. `MAX_CONTAINER_SLOTS` → `ContainerSlotRegistry.MAX_SLOTS`. The `handleContainerFilled` timer's separate slot-free + array-splice collapse into one `slots.remove()` that returns the freed slot.
- **[STEP 0]** First removed the dead private `getContainerBySlotIndex` (referenced only at its own definition, verified repo-wide) in its own commit, per the pre-refactor dead-code rule.

Behavior-preserving: same dual-array semantics, same emit order, same slot-assignment precedence (preferred-then-vacant, one preferred slot per batch). The container-result and emit paths are unchanged. `ContainerManager` 838 → 799 lines.

---

## Resolved in the QA-006 GeometryRenderer pass

Advanced QA-006 by a **third** collaborator extraction, this time a pure-logic dedupe rather than a bookkeeping class. `GeometryRenderer` (893 lines) held the rounded-polygon corner-rounding algorithm **twice** — `createRoundedPolygonPath2D` (public, emits to a `Path2D`) and `createRoundedPolygonPath` (private, emits to a `CanvasRenderingContext2D`) — near-verbatim ~130-line copies of the same edge-vector / safe-radius / quadratic-curve math, differing only in their sink. That algorithm is now a single pure descriptor; both methods are thin replay loops.

- **[describeRoundedPolygonPath]** New `src/shared/rendering/RoundedPolygonPathDescriptor.ts` — a pure `describeRoundedPolygonPath(points, cornerRadius, closed) → RoundedPolyOp[]` that returns the ordered path operations (`moveTo` / `lineTo` / `quadraticCurveTo` / `closePath`) as plain data. No `Path2D`, no canvas, no side effects. Owns the authoritative `Math.max(3, cornerRadius)` floor, the `safeRadius = min(radius, len1/2, len2/2)` per-edge clamp, and the closed / open / degenerate-edge branching — all ported verbatim. 12 characterization tests.
- **[GeometryRenderer consumers]** Both `createRoundedPolygon*` methods now `switch` over the descriptor's ops and replay them into their sink. The public `createRoundedPolygonPath2D` (4 external callers across `Shape` / `ShapeRenderer`) keeps its signature and its `DEBUG_CONFIG.logPolygonRounding` debug log (still gated after the `< 2` short-input early return, so it never fires for empty input — byte-identical to before). The private `createRoundedPolygonPath` keeps its load-bearing `ctx.beginPath()` that `renderPolygon` relies on before its `fill()` / `stroke()`. `GeometryRenderer` 893 → 680 lines (−213), and the duplicated algorithm is gone.

Behavior-preserving and value-identical: the same coordinates are emitted in the same order. This mirrors the existing `ShapePathDescriptor` precedent (`describeShapePath` → `Path2D` replay) and is the same reason `CollisionUtils.test.ts` already mocks `Shape` to keep the canvas-backed `GeometryRenderer` out of the node vitest environment — extracting the pure geometry is the direction the suite was already straining toward. Pure-logic extraction (no rendering/physics), so the build + tests cover it; the only merge-time eyeball is visual (item 15).

---

## Resolved in the QA-006 ScrewManager STEP 0 pass

Started the ScrewManager split the same way every prior QA-006 manager pass does — a STEP 0 dead-code sweep before any structural extraction (`f3d49d2` precedent). `ScrewManager` (901 lines) had already been decomposed into six services under `src/game/systems/screw/` (the real single-responsibility split happened earlier), so the manager itself is mostly an orchestrator. Its *consumed* public surface is just `getAllScrews` / `update` / `isScrewBlocked` — everything else is event-driven through `ScrewEventHandler`. A repo-wide caller audit (direct calls, dynamic bracket access, event-handler wiring, tests, interfaces) showed 8 manager methods with **zero** callers. All removed; the gate stayed green because nothing referenced them.

- **[ScrewManager — 6 public dead methods]** `getRemainingScrewCountsByColor` (a 50-line counter orphaned when `handleRemainingScrewCountsRequested` moved to the pure `RemainingScrewCounter` in QA-003 pass 2), `cleanupStaleReservations` (a public wrapper never called), `removeScrewFromShape`, `getAnimatingScrews`, `getScrew`, and `updateScrewPositions` (position sync is owned by `LayerManager.updateShapePositions` → `screw.updateFromAnchorBody`; the wrapper was already dead).
- **[ScrewManager — 2 private dead delegators]** `checkScrewRemovability` / `getBlockingShapes` (thin delegators to `ScrewCollisionService`; their collision-service namesakes are that service's own *alive* methods — a different class, correctly left in place).
- **[Cascade — service methods whose only caller was a removed wrapper]** `ScrewPhysicsService.updateScrewPositions` + its private helper `logSingleScrewCompositeBodies` + the `IScrewPhysicsService` declaration (this supersedes the QA-003 cc work on `updateScrewPositions` — it reduced the complexity of a method that was already unreachable); `ScrewAnimationService.getAnimatingScrews` + the `IScrewAnimationService` declaration.

Result: `ScrewManager` 901 → 766, `ScrewPhysicsService` 467 → 397, `ScrewAnimationService` 143 → 133. **215 deletions, 0 additions** — pure dead-code removal, no behavior change, no new tests required (the removed code had no callers and no tests). Gate green (lint 0/0, typecheck clean, build ok, 278/278). What remains in `ScrewManager` is legitimately orchestrator glue (state, service wiring, the `update()` loop, event callbacks); the cohesive-responsibility extractions still available there are smaller and lower-value than splitting the largest untouched manager, so the next QA-006 structural pass should target **LayerManager (1192)** ahead of squeezing `ScrewManager` further.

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
11. **QA-003 hotspot pass 3** (6 functions, cc 21–23 → ≤20). Three are pure/diagnostic-only and need no play-test: `computeRemainingScrewCounts` (per-phase split, 13 existing tests), `updateScrewPositions` (only debug logging moved), `renderBodyDebug` (debug-only overlays, each block moved verbatim). Three touch rendering/physics and deserve a merge-time eyeball, though each is a verbatim move: **`getShapePath`** — shape fill/outline should render identically across circle/rectangle/polygon-family/capsule/custom path shapes (the `Path2D` construction calls are byte-identical; the decision logic is pinned by 23 new descriptor tests); **`removeConstraintOnly`** — removing the last screw should still drop a shape fully dynamic, removing the second-to-last should make it partially dynamic / swing on the remaining screw; **`handlePhysicsBodyAdded`** — screws should still generate when a physics body is added from another source (and not double-generate for shapes that already carry screws).
12. **QA-004 — PropertyPanel split** (5 steps, all behavior-preserving; 43 new characterization tests pin the pure logic). The editor UI itself deserves a merge-time eyeball: open the editor, select a shape, and confirm every section renders and edits — **Basic** (id/name/category/enabled), **Dimensions** (toggle Type fixed↔random: width/height/radius/scale collapse to one field or expand to Min/Max; edit a `.min`/`.max` in fixed mode; set Sides; a radius disables width/height), **Physics**, **Rendering**, **Screw Placement** (switch strategy — corners/perimeter/grid/capsule show their fields; custom shows the canvas-click note; Min Separation always visible), **Visual**, **Behavior**. Random/Reset buttons should still work. The one gameplay-adjacent behavior is the dimension Type-switch math — verify a shape keeps sane dimensions after toggling fixed↔random (collapse-to-average and expand-to-±20% range).
13. **ARC-009 — editor component sync mechanism** — PropertyPanel, SimulationControls, ToolPalette, and useDarkMode now read their state via `useSyncExternalStore` instead of subscribe-in-`useEffect`. The driving values are identical; only the binding mechanism changed, so this folds into the item-12 editor play-test. Confirm in the editor: the **Property Panel** reflects property edits live (and re-renders on a property change, *not* when you merely toggle simulation); the **Simulation Controls** reflect running / debug / has-shape state and the Play/Pause/Reset/Debug buttons work; the **Tool Palette** highlights the active tool and switches on click; **dark mode** (if exercised) follows the OS `prefers-color-scheme` preference.

14. **QA-006 — ContainerSlotRegistry** (behavior-preserving; 20 characterization tests pin the registry in isolation). The container storage + fixed-slot layout was extracted out of `ContainerManager` into a collaborator; the integration deserves a merge-time eyeball folded into the existing QA-006 play-test: across a full level, confirm containers still **place** at level start (up to 4 fixed slots), **fill** as screws transfer in, **fade out + remove** when full, **fade in replacements** in the vacated/preferred slot, **reposition** on resize/bounds-change, and the **level-completion burst** still fires when the last container is removed.

15. **QA-006 — describeRoundedPolygonPath** (behavior-preserving; 12 characterization tests pin the descriptor; pure-logic extraction verified by the gate). The rounded-polygon corner math was deduplicated out of `GeometryRenderer` into a pure descriptor that both the `Path2D` and ctx sinks replay. The one merge-time eyeball is visual: polygon-family shapes (triangle / pentagon / hexagon / heptagon / octagon), custom ≥3-vertex shapes, rectangles with `cornerRadius`, and capsules should render with the same rounded corners / outlines as before — the `Path2D` and ctx construction calls are byte-identical (moved, not changed), so any visible difference would be a regression.

---

## Still requires manual intervention (0 deferred + 3 partial)

The genuinely large refactors the audit classified as long-term; they need characterization **and** system tests first:

- **[QA-003] ✅ done.** Every function in `src/` is ≤ cc 20 (full-codebase `complexity` sweep returns 0 — including `PropertyPanel.tsx` after QA-004).
- **[QA-004] ✅ resolved** — see "Resolved in the QA-004 pass" above. (`PropertyPanel` 880→227 lines, `FormField` extracted, all sections via typed descriptors, 0 `as unknown` casts.)
- **[QA-006] (3 collaborators done + ScrewManager STEP 0)** `LayerScrewReadinessTracker` extracted from LayerManager; `ContainerSlotRegistry` extracted from ContainerManager (838 → 799); `describeRoundedPolygonPath` extracted from GeometryRenderer (893 → 680, deduped the two `createRoundedPolygon*` copies); ScrewManager STEP 0 removed 8 dead methods + the orphaned service cascade (ScrewManager 901 → 766, ScrewPhysicsService 467 → 397, ScrewAnimationService 143 → 133). Remaining: LayerManager's other responsibilities (largest at 1192), ScrewManager's structural split (now mostly orchestrator glue), and ContainerManager's residuals (transfer handling, fade animation, burst FX).
- **[ARC-021] (partial)** — `style={{}}` → Tailwind migration + `PropertyPanel`/editor inline styles.
- **[SEC-002] (partial)** — 2 moderate `next`→`postcss` vulns remain; need next ≥ 16.3.0 (latest stable 16.x is 16.2.10). `--force` downgrades next to 9.x. Build-time-only; re-run `npm audit fix` after the next release.

---

## Verification Results

- **Build**: ✅ `next build` compiles, TS clean, all routes prerendered.
- **Tests**: ✅ 22 files, **278/278** — StateManager 12, SharedEventBus 7 + DI 3, CollisionUtils 10, ShapeValidator 7, BaseSystem.liveness 5 (ARC-007), gameStore 8 (ARC-009/022), SeededRandom 7 (deterministic gen), LayerScrewReadinessTracker 13 (QA-006), **ContainerSlotRegistry 20** (QA-006), **RoundedPolygonPathDescriptor 12** (QA-006), ButtonStyles 14 (QA-003), DimensionGenerator 16 (QA-003), PerimeterPoints 12 (QA-003), EditorShapeBodyBuilder 13 (QA-003), StrategyFieldValidators 19 (QA-003), PropertyRuleValidators 21 (QA-003), RemainingScrewCounter 13 (QA-003), ShapePathDescriptor 23 (QA-003 pass 3), **propertyChangePlanner 13** (QA-004), **propertyFieldDescriptors 22** (QA-004), **formFieldUtils 8** (QA-004).
- **Lint**: ✅ **0 errors, 0 warnings** (`no-console` enforced).
- **Type Check**: ✅ `tsc --noEmit` clean.

---

## Next Steps

1. **Merge-readiness**: the behavioral changes above are play-tested except this session's QA-004 editor changes and the ARC-009 editor-component migration — add them to the merge-time play-test per items 12–13. Branch `fix/audit-remediation` (55 commits) is ready to review/merge — **not pushed** (awaiting confirmation). All QA-004 refactors are behavior-preserving and characterization-test-pinned (43 new tests); the ARC-009 migration is behavior-preserving (same store values drive the same UI; only the React binding mechanism changed). This session's ScrewManager STEP 0 is pure dead-code removal (215 deletions, 0 additions) — no behavior to play-test.
2. **QA-003, QA-004, and ARC-009 are complete** — 0 cc>20 functions anywhere in `src/`, and `react-hooks/set-state-in-effect` is enforced at error. Remaining Tier-D work, in rough value order: **QA-006** — ScrewManager STEP 0 done (8 dead methods + cascade removed, 901 → 766); its remaining size is orchestrator glue, so the higher-value next split is **LayerManager (1192, largest)**, then ContainerManager's residuals (transfer/animation/burst); 3 collaborators already extracted (LayerScrewReadinessTracker, ContainerSlotRegistry, describeRoundedPolygonPath; GeometryRenderer 893 → 680 done); then **ARC-021** (`style={{}}` → Tailwind + the ~20 `PropertyPanel`/editor inline styles). Pattern that worked across QA-003 / QA-004 / ARC-009 / QA-006: characterize first → behavior-preserving extract/registry (or `useSyncExternalStore` for external-store bindings) → verify gate → commit → play-test core-logic changes.
3. **Re-run `/audit`** to refresh AUDIT.md against current state.
