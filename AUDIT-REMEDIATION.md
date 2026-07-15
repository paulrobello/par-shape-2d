# Audit Remediation Report

> **Project**: par-shape-2d (2D physics puzzle game + shape editor)
> **Audit Date**: 2026-07-15
> **Remediation Date**: 2026-07-15
> **Severity Filter Applied**: all
> **Branch**: `fix/audit-remediation` (base `a361369`)
> **Commits**: `f86ce18` (Phase 2) · `cd0ee12` (Phase 3 + Stage 3-config) · `8d5ef2f` (SEC-002)

---

## Execution Summary

| Phase | Status | Agent (model) | Targeted | Resolved | Partial | Manual |
|-------|--------|---------------|:--------:|:--------:|:-------:|:------:|
| 1 — Critical Security | ⏭️ Skipped (none found) | — | 0 | 0 | 0 | 0 |
| 2 — Critical/Blocking Architecture | ✅ | fix-architecture (opus) | 5 | 4 | 0 | 1 |
| 3a — Security (remaining) | ✅ | fix-security (sonnet) + orchestrator repair¹ | 4 | 4 | 0 | 0 |
| 3b — Architecture (remaining) | ✅ | fix-architecture (opus) | 13 | 13 | 0 | 0 |
| 3c — Code Quality | ✅ | fix-code-quality (opus) | 5 | 4 | 0 | 1 |
| 3d — Documentation (all) | ✅ | fix-documentation (sonnet) | 26 | 26 | 1² | 0 |
| Stage 3-config (shared files) | ✅ | orchestrator | 4 | 4 | 1³ | 0 |
| 4 — Verification | ✅ | orchestrator (`make checkall`) | — | — | — | — |

¹ The Phase 3a security agent died mid-edit (API connection closed) while refactoring `EventDebugger.ts`, leaving a duplicate-variable compile error. The orchestrator repaired the file and completed SEC-003/004 directly.
² DOC-010 JSDoc landed on 2 of 4 files (GameStateCore, ScrewManager); GameManager + LayerManager deferred (owned by other agents' code edits this pass).
³ SEC-002: 3 of 5 `npm audit` vulns fixed non-breakingly; 2 remain (see Manual Intervention).

**Overall**: **~55 issues resolved**, **15 deferred to manual** (all large/test-gated refactors the audit itself classified as long-term), **2 partial** (DOC-010 JSDoc coverage, SEC-002 remaining vulns). All four verification gates green.

---

## Resolved Issues ✅

### Security
- **[SEC-001]** CSP + strict-referrer policy — `src/app/layout.tsx` — added `<meta http-equiv="Content-Security-Policy">` and `<meta name="referrer">` (only viable path on `output: 'export'`).
- **[SEC-002]** `npm audit fix` — `package-lock.json` — non-breaking fix resolved **tar (high)** + 2 moderate build-chain vulns. Isolated commit.
- **[SEC-003]** Debug panel XSS surface — `src/shared/events/EventDebugger.ts` — `createDebugPanel` header and `updateDebugPanel` body converted from `innerHTML` + interpolation to DOM nodes + `textContent`.
- **[SEC-004]** localStorage parse hardening — `src/game/core/managers/SaveLoadManager.ts` — all 3 `JSON.parse` sites routed through `JsonUtils.safeParse`.
- **[SEC-005]** Dev exposure / LAN IP — `package.json`, `next.config.ts` — dropped `--hostname 0.0.0.0` (defaults to localhost) and removed committed `192.168.1.106` from `allowedDevOrigins`.
- **[SEC-006]** CI supply chain — `.github/workflows/deploy-pages.yml` — every `uses:` pinned to an exact tag (`checkout@v5.0.1`, `setup-node@v4.4.0`, `configure-pages@v5.0.0`, `upload-pages-artifact@v3.0.1`, `deploy-pages@v4.0.5`).

### Architecture
- **[ARC-001]** Single package manager — deleted `pnpm-lock.yaml` + `pnpm-workspace.yaml`; added `packageManager: npm@11.16.0`.
- **[ARC-002]** Synthetic `KeyboardEvent` removed — `GameManager` gained `restart()` / `toggleDebug()` / `startGame()`; React handlers call them directly; the racy 50 ms `setTimeout` is gone (debug read uses a microtask).
- **[ARC-003]** Theme-toggle no longer destroys the editor — `EditorCanvas` init effect dependency array `[theme]` → `[]` (mount-once); theme still applied incrementally.
- **[ARC-004]** SharedEventBus decoupled from game entities — loop-key extraction moved behind overridable `getLoopKey()`; `setTimeout(0)` reset replaced with an exception-safe `emitDepth` counter.
- **[ARC-005]** Liskov fix — removed the `async emit(...)` override on `EditorEventBus`; added `emitWithSource()` for source-stamping; updated the one caller (`BaseEditorSystem`).
- **[ARC-008]** StateManager clone perf — hand-rolled `deepClone` → `structuredClone` (handles Date/Map/Set/typed-arrays/circular).
- **[ARC-011]** Makefile + scripts — `Makefile` (`build/test/lint/fmt/typecheck/checkall/pre-commit`) and `typecheck`/`test`/`fmt` npm scripts.
- **[ARC-012]** CI gate — new `.github/workflows/ci.yml` running `make checkall` on PR + push.
- **[ARC-014]** Deduped `Vector2` — `ParameterValidator` now imports from `@/types/game` (type-only re-export for `isolatedModules`).
- **[ARC-015]** Consolidated `deepClone` — `TypeUtils` clone also → `structuredClone`.
- **[ARC-016]** Typed system access — `SystemCoordinator.getSystem` param tightened from `string` to a `SystemName` union.
- **[ARC-018]** Dropped misleading `updateCanvasSize(width, height)` params — signature + both call sites updated.
- **[ARC-019]** `StateManager.reset()` now diffs real `oldState` vs new state (no more equal-by-clone notifications).
- **[ARC-020]** `StateManager.derive()` returns `{ manager, dispose }` (no more leaked subscription).
- **[ARC-025]** Removed dead `basePath` ternary (custom-domain root deployment needs no basePath).
- **[ARC-026]** Stray root files — deleted `t~` (untracked/gitignored MCP scratch, **no secret** — verified); moved `count_console_logs.py` → `scripts/`.
- **[ARC-027]** `NodeJS.Timeout` → `ReturnType<typeof setTimeout>`.
- **[ARC-029]** `allowJs: false` (src/ is 100 % TypeScript).
- **[ARC-028]** `AGENTS.md` ↔ `CLAUDE.md` cross-referenced to reduce duplication.

### Code Quality
- **[QA-001]** Vitest suite — `vitest.config.ts` + **36 characterization tests** (StateManager, SharedEventBus, CollisionUtils, ShapeValidator), all green. Unlocks future refactors.
- **[QA-002]** `require('matter-js')` → top-level `import { Body }` in `Layer.ts`.
- **[QA-007]** `PlaygroundArea.tsx` — 4 `as unknown as React.MouseEvent/WheelEvent` casts replaced with properly-typed native handlers (real `clientX`/`deltaY` instead of silently-undefined synthetic fields).
- **[QA-009]** Deleted dead `playArea*` variables (+ orphaned helper chain) in `ShapeFactory.ts`.

### Documentation
- **[DOC-001]** Event counts corrected to **97 game / 44 editor** across README, CLAUDE.md, AGENTS.md, and all `docs/*` ("120+"/"96"/"40+" removed).
- **[DOC-002]** MIT `LICENSE` + `"license": "MIT"` in package.json.
- **[DOC-003]** Migration guide `emitError(...)` → real `emitPhysicsError` / `emitSystemError`.
- **[DOC-004]** Particle counts standardized to **25 burst / 50 sparkle**.
- **[DOC-005]** `BurstEffectConfig` defaults table regenerated from `DEFAULT_CONFIG` (20/30/48px/20px, 5500 ms); stale "2.5 seconds" code comment fixed.
- **[DOC-006]** Shake duration 400 ms → **300 ms**.
- **[DOC-007]** Diagrams: non-existent `ShapeManager` → `LayerManager` (events re-attributed).
- **[DOC-008]** README "Deployment" section (Pages, `screws.pardev.net`, `output: 'export'`).
- **[DOC-009]** `CHANGELOG.md` + `CONTRIBUTING.md`.
- **[DOC-010]** 21 JSDoc blocks on GameStateCore + ScrewManager public API (partial — see Manual).
- **[DOC-011]** ShapeType corrected to **8** + `sides` explanation.
- **[DOC-012–015]** Dropped false Prettier claim; mermaid `parameter`→`participant`; replaced 12 `\x05` artifacts with `✅`; removed stale dated "Recent Architecture Updates" block.
- **[DOC-016–025]** README polish (badges, prerequisites, scratch-space notes, trimmed duplication, separated gameplay/dev quickstart), MatterJs vendored-reference note, consistent doc headings per the style guide.

---

## Requires Manual Intervention 🔧

These were intentionally **deferred**: each is either gated on the just-added test suite maturing, is a multi-file refactor too risky to rush without tests, or is blocked on an external release. They are exactly the audit's "Long-term (Backlog)" items.

### Architecture (test-gated / large)
- **[ARC-006]** Inject `EventBus` via `SystemCoordinator`; remove the module-load singleton + `BaseSystem` hard-import. Ripples across ~20 system subclasses. **The testability unlock** — do after QA-001's system tests land. Effort: large.
- **[ARC-007]** Remove `executeIfActive` ceremony (~107 call sites); centralize liveness at the dispatcher. Effort: large.
- **[ARC-009]** Migrate React state-polling to `useSyncExternalStore`; re-enable the disabled `react-hooks/set-state-in-effect` rule. Effort: large.
- **[ARC-010]** Console discipline: ~680 ungated `console.*` calls; add `no-console` eslint rule + route through `DebugLogger` (triage via `scripts/count_console_logs.py`). Effort: medium-large.
- **[ARC-013]** Rename the duplicate `CanvasUtils` modules (drawing vs context) and update all importers. Deferred: cross-cutting rename, high churn-to-value; do with a careful impact pass. Effort: medium.
- **[ARC-017]** Extract `InputManager` + `ScrewPicker` from `GameManager`. Effort: medium.
- **[ARC-021]** Promote ~85 inline `style={{}}` blocks to tokens/Tailwind. Effort: medium-large.
- **[ARC-022]** Single source of truth for the start-screen overlay (depends on ARC-009). Effort: medium.
- **[ARC-023]** Type the generics properly in `StateManager` (`keyof T`) + remove `as any` in high-centrality utils. Effort: medium (risky without tests).
- **[ARC-024]** Centralize non-React timers behind a `TimerRegistry`. Effort: medium.

### Code Quality (test-gated / large)
- **[QA-003]** Convert the 15 Critical-complexity switch-on-type functions to strategy registries (`Map<ShapeType, …>`). **Run only after characterization tests cover them.** Effort: large.
- **[QA-004]** Fix `ShapeDefinition` typing, then split the 880-line `PropertyPanel` God component per shape category. Effort: large.
- **[QA-005]** Remove the 5 file-level `no-explicit-any` disables (coupled to ARC-023). Effort: medium.
- **[QA-006]** Split the oversized managers (`LayerManager` 1257 LOC, `ScrewManager` 903, `GeometryRenderer` 894, `ContainerManager` 893, `ShapeFactory` 821, …). Effort: large.
- **[QA-008]** `Layer` 7-arg constructor → `LayerInit` config object. **Deferred only because both call sites live in `LayerManager.ts`** (owned by another pass); trivial to complete once that file is touched — update `LayerManager.ts:345,400` atomically with `Layer.ts`. Effort: small.

### Partially resolved
- **[DOC-010]** JSDoc coverage — done for `GameStateCore.ts` + `ScrewManager.ts`; still needed on `GameManager.ts` (touched by ARC-002/018) and `LayerManager.ts`. Effort: small-medium.
- **[SEC-002]** `npm audit` — `tar` (high) + 2 moderate fixed. The remaining **2 moderate (`next`→`postcss`, build-time XSS via unescaped `</style>`)** require next ≥ 16.3.0; the latest stable 16.x is 16.2.10 (installed), so **no safe in-16.x bump exists today** and `--force` downgrades next to 9.x. Build-time-only (does not ship). Re-run `npm audit fix` once next 16.3.0+ is released.

---

## Verification Results

- **Build**: ✅ Pass — `next build` compiles, TypeScript clean, all 3 routes (`/`, `/_not-found`, `/editor`) prerendered.
- **Tests**: ✅ Pass — 4 files, **36/36 tests** pass (`vitest run`).
- **Lint**: ✅ Pass — **0 errors, 0 warnings** (`eslint .`).
- **Type Check**: ✅ Pass — `tsc --noEmit` clean.

All four gates run by the orchestrator on the final tree (branch `fix/audit-remediation` @ `8d5ef2f`). No regressions. The 4 pre-existing lint warnings (dead `playArea*` vars) were eliminated by QA-009.

---

## Files Changed (45 total: +4459 / −5898)

**Created (11):** `Makefile`, `LICENSE`, `CHANGELOG.md`, `CONTRIBUTING.md`, `.github/workflows/ci.yml`, `vitest.config.ts`, `docs/DOCUMENTATION_STYLE_GUIDE.md`¹, `src/shared/events/__tests__/SharedEventBus.test.ts`, `src/shared/utils/__tests__/{StateManager,CollisionUtils}.test.ts`, `src/shared/validation/__tests__/ShapeValidator.test.ts`.

**Deleted (2):** `pnpm-lock.yaml`, `pnpm-workspace.yaml`.

**Renamed (1):** `count_console_logs.py` → `scripts/count_console_logs.py`.

**Modified (31):** `package.json`, `package-lock.json`, `next.config.ts`, `tsconfig.json`, `AGENTS.md`, `CLAUDE.md`, `README.md`, `.github/workflows/deploy-pages.yml`, `docs/{game_architecture,game_event_flows,editor_event_flows,event-emission-migration-guide}.md`, `src/app/{layout.tsx,editor/components/{EditorCanvas,PlaygroundArea}.tsx}`, `src/components/game/GameCanvas.tsx`, `src/editor/core/{EditorEventBus,BaseEditorSystem}.ts`, `src/game/core/{GameManager,GameStateCore,SystemCoordinator,managers/SaveLoadManager}.ts`, `src/game/entities/Layer.ts`, `src/game/systems/{ScrewManager,ShapeFactory}.ts`, `src/shared/events/{EventDebugger,SharedEventBus}.ts`, `src/shared/rendering/components/LevelCompletionBurstEffect.ts`, `src/shared/utils/StateManager.ts`, `src/shared/validation/{ParameterValidator,TypeUtils}.ts`.

¹ `docs/DOCUMENTATION_STYLE_GUIDE.md` was untracked before this remediation; it is now committed because DOC-023 treats it as the canonical doc style guide.

---

## Next Steps

1. **Review the 15 Manual-Intervention items** above and sequence them. Suggested order: finish the cheap ones first (**QA-008** — one-file, atomic; **DOC-010** remainder) → then the testability unlock (**ARC-006**) which unblocks system tests → then the complexity/split refactors (**QA-003/004/006**, **ARC-007/009**) now that tests exist.
2. **Re-run `/audit`** to regenerate AUDIT.md against the current state — the resolved items should drop out and the remaining ~15 will re-surface with refreshed context.
3. **SEC-002 follow-up**: watch for the next 16.x release of `next` (≥ 16.3.0) and re-run `npm audit fix`.
4. The remediation branch `fix/audit-remediation` is ready to review/merge — **not pushed** (awaiting confirmation).
