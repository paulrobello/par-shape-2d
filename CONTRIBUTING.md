# Contributing

Contributions are welcome. This guide covers the human-facing workflow; agent-specific guidance lives in [`AGENTS.md`](./AGENTS.md) and the canonical project overview is in [`CLAUDE.md`](./CLAUDE.md).

## Prerequisites

- Node.js 22 (matches the deploy workflow; use a version manager such as `nvm`/`fnm` if needed)
- npm (bundled with Node)

## Setup

```bash
npm install
```

## Development

```bash
npm run dev        # Start the dev server (interactive only — do not run in CI/headless shells)
npm run lint       # ESLint flat config
npm run typecheck  # tsc --noEmit
npm run build      # Production build — use this to verify changes
```

The verification gate before opening a pull request:

```bash
npm run lint && npm run typecheck && npm run build
```

> **Note:** `npm run dev` and `npm start` open long-running servers and can hang headless shells. Validate changes with `lint`, `typecheck`, and `build` instead.

## Testing

There is no formal test runner wired into the gate yet. Until there is:

- Use the manual scenarios and fixtures under `test_shapes/`.
- In-game, press **D** to enable debug mode. Useful debug keys: **C** (complete level), **G** (game over), **R** (restart), **Shift+Click** (force screw removal).
- If you add tests, colocate them as `*.test.ts` next to the module and prefer keeping pure logic under `src/shared` or `src/game/utils` for future coverage.

## Commit Messages

Use [Conventional Commits](https://www.conventionalcommits.org/):

```text
feat(editor): add grid snapping to the draw tool
fix(physics): resolve constraint removal race
docs: correct event counts in README and architecture notes
chore(deps): upgrade eslint to v9
refactor: extract screw collision logic into a service
```

Common prefixes: `feat`, `fix`, `docs`, `chore`, `refactor`, `test`, `perf`, `style`.

## Pull Requests

- Keep PRs small and focused.
- Before opening: run `npm run lint && npm run typecheck && npm run build`.
- Include:
  - A concise description of what changed and why.
  - Linked issues (for example, `Closes #123`).
  - Screenshots or a short screen recording for anything visual.
  - Manual test steps a reviewer can follow.
- Linter output must be clean.

## Documentation

Update documentation when making architectural or event-related changes:

- `docs/game_architecture.md` — system documentation.
- `docs/game_event_flows.md` — canonical game event catalog (event counts are verified against `src/game/events/EventTypes.ts`).
- `docs/editor_event_flows.md` — editor event flows.
- `docs/MatterJs_docs/` — vendored upstream Matter.js reference; do not edit as project docs.
- `CHANGELOG.md` — add an entry under `## [Unreleased]` for user-visible changes.

Follow [`docs/DOCUMENTATION_STYLE_GUIDE.md`](./docs/DOCUMENTATION_STYLE_GUIDE.md) for new or substantially revised documentation.

## Code of Conduct

Be respectful and constructive in issues, pull requests, and review feedback. Report unacceptable behavior to the repository owner.
