# Audit Remediation Report

> **Project**: par-shape-2d (2D physics puzzle game + shape editor)
> **Audit Date**: 2026-07-15 · **Remediation Date**: 2026-07-15
> **Severity Filter**: all · **Branch**: `fix/audit-remediation` (base `a361369`)
> **Final gate**: `make checkall` ✅ (lint 0/0, typecheck clean, 39/39 tests, build success)

## Commits (10)
`f86ce18` Phase 2 · `cd0ee12` Phase 3 + config · `8d5ef2f` SEC-002 · `8330264` report · `8eff2b8` ARC-006 · `222a9e7` ARC-013 · `5b70c63` Wave 3 (ARC-017/QA-008/ARC-023+QA-005/DOC-010) · `7724f3f` ARC-024 · `d3b3916` ARC-010 · (report update).

---

## Execution Summary

The remediation ran in two stages: the **initial `/fix-audit` pass** (Phases 1–5) and an **extended refactoring pass** the user authorized afterward (Waves 1–4) to pull in the test-gated items that became safe once the Vitest suite (QA-001) and EventBus DI (ARC-006) landed.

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
| SEC-002 npm audit | ◑ partial | 3/5 vulns fixed (2 blocked on next release) |

**Overall: 62 of 69 issues resolved.** 7 deferred (all Tier-D refactors that need a *mature* test suite — characterization + system tests), 1 partial (SEC-002, externally blocked). All gates green.

---

## Resolved in the extended pass (beyond the initial `/fix-audit`)

- **[ARC-006]** EventBus DI — singleton removed; `SystemCoordinator` owns the bus and injects it into every `BaseSystem` via constructor (+ 3 DI tests). The testability unlock.
- **[ARC-013]** Renamed the duplicate `CanvasUtils` → `CanvasDrawing` (class) + `CanvasContext` (pure fns), 6 importers updated. *(Found `CanvasDrawing` has zero importers — dead-code candidate.)*
- **[ARC-017]** Extracted `InputManager` + `ScrewPicker` from GameManager; 14 GameManager JSDoc blocks.
- **[ARC-023] + [QA-005]** Typed `StateManager` generics properly (`keyof T`); removed 4 file-level `no-explicit-any` disables (CollectionUtils, ThrottleUtils, ValidationUtils, StateManager) and typed every surfaced `any`.
- **[ARC-024]** New `TimerRegistry`; **fixed 3 genuine timer leaks** (HoldingHoleManager, ContainerManager, ProgressTracker — callbacks firing against destroyed managers).
- **[ARC-010]** ~493 `console.log`/`info` routed through `DebugLogger`; `no-console: ['error',{allow:['warn','error']}]` enforced; diagnostic/sink files carry justified file-level disables.
- **[QA-008]** `Layer` 7-arg constructor → `LayerInit` config object.
- **[DOC-010]** JSDoc completed on GameManager + LayerManager (the 2 files deferred in the initial pass).

*(The initial pass's ~55 resolved items are listed in git history; key ones: ARC-001/002/003/011, SEC-001/003/004/006, all 13 Phase-3b arch fixes, QA-001 Vitest + 36 tests, QA-002/007/009, DOC-001…025 + ARC-028.)*

---

## Behavioral changes to verify before merge 🔧

These are correct improvements, but they change runtime behavior and there is **no system-level test coverage** yet — manual play-testing is recommended (esp. restart / game-over / theme-toggle / HMR):

1. **ARC-017 (InputManager.detach)** — the old `onDestroy` removed canvas listeners via a reference that was *already nulled*, so click/touch listeners **leaked on every destroy**. They now actually get removed. Strict improvement; verify re-init/HMR.
2. **ARC-024** — three previously-uncancellable timers are now cancelled on destroy (the leak fix).
3. **ARC-006** — event flow now runs through injected buses; verify a full play session.

---

## Still requires manual intervention (7 + 1 partial)

These are the genuinely large refactors the audit classified as long-term; they need characterization **and** system tests first (ARC-006 + more tests unlock them):

- **[QA-003]** 15 Critical-complexity switch-on-type → strategy registries (12 files). Large.
- **[QA-004]** Fix `ShapeDefinition` typing, split the 880-line `PropertyPanel` God component. Large.
- **[QA-006]** Split oversized managers (LayerManager 1257, ScrewManager 903, …). Large.
- **[ARC-007]** Remove `executeIfActive` across ~107 call sites; dispatcher owns liveness. Large.
- **[ARC-009]** `useSyncExternalStore` migration; re-enable the disabled React hooks rule. Large.
- **[ARC-021]** Promote ~85 inline `style={{}}` → tokens/Tailwind. Med-large.
- **[ARC-022]** Single source of truth for the start-screen (depends on ARC-009). Medium.
- **[SEC-002] (partial)** — 2 moderate `next`→`postcss` vulns remain; need next ≥ 16.3.0 (latest stable 16.x is 16.2.10). `--force` downgrades next to 9.x. Build-time-only; re-run `npm audit fix` after the next release.

---

## Verification Results

- **Build**: ✅ `next build` compiles, TS clean, all 3 routes prerendered.
- **Tests**: ✅ 5 files, **39/39** (StateManager 12, SharedEventBus 7+DI 3, CollisionUtils 10, ShapeValidator 7).
- **Lint**: ✅ **0 errors, 0 warnings** (`no-console` enforced).
- **Type Check**: ✅ `tsc --noEmit` clean.

---

## Next Steps

1. **Manual play-test** the 3 behavioral changes above (restart/game-over/theme-toggle/HMR) before merge — no system tests yet.
2. **Grow the test suite**: add system-level tests (now possible post-ARC-006) covering input, screw-picking, layer/level lifecycle. That unblocks the Tier-D refactors.
3. **Tier-D refactors** (QA-003/004/006, ARC-007/009/021/022) — sequence after system tests land.
4. **Re-run `/audit`** to refresh AUDIT.md against current state.
5. Branch `fix/audit-remediation` (10 commits, ~110 files changed) is **ready to review/merge — not pushed** (awaiting confirmation).
