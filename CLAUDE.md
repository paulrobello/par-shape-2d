# CLAUDE.md

This file provides guidance to Claude Code when working with this repository.

> Agent-facing build/style/workflow detail lives in [`AGENTS.md`](./AGENTS.md); this file holds the canonical project overview and the doc index. The two intentionally overlap only on essentials.

## Development Commands

- `npm run build` - Build for production (use this to verify changes)
- `npm run lint` - Check code quality
- `npm run dev` - Start dev server (don't run this, it hangs)
- `make checkall` - Run lint, type checking, static export and Vitest. Serve `out/` for a local preview.

## Code Style

- Use proper TypeScript types, avoid `any` and `unknown`
- Check for existing shared functionality before creating new features
- Use shared utilities: DebugLogger, HapticUtils, ANIMATION_CONSTANTS, UI_CONSTANTS
- Add debug logging behind DEBUG_CONFIG gates
- Prefer shared resources for game/editor common functionality

## Workflow

- **Important:** Run `npm run lint && npm run build` after code changes. You do not need to run lint and build for documentation changes.
- ALWAYS update documentation when making architectural or event related changes
- Commit changes with descriptive messages
- Use `uv run` for Python scripts

## Project Overview

2D physics puzzle game with shape editor built on Next.js, TypeScript, and Matter.js. Features event-driven architecture with shared utilities framework.

**Core Architecture:**
- Event-driven system with 97 game events and 44 editor events (canonical counts; see `docs/game_event_flows.md`)
- Shared utilities in `src/shared/` (rendering, animation, haptics, debugging)
- Matter.js physics with poly-decomp-es
- Responsive game and editor with safe-area-aware controls and canvas rendering

## Documentation

- `docs/game_architecture.md` - Detailed system documentation
- `docs/game_event_flows.md` & `docs/editor_event_flows.md` - Event flows (canonical event counts live here)
- `docs/MatterJs_docs/` - Vendored upstream Matter.js reference; not maintained as project docs
- `CHANGELOG.md` - Notable changes per release
- `CONTRIBUTING.md` - Human-facing contribution guide
