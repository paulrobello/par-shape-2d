# Contributing

Contributions are welcome. This guide covers the human-facing workflow; agent-specific guidance lives in [`AGENTS.md`](./AGENTS.md) and the canonical project overview is in [`CLAUDE.md`](./CLAUDE.md).

## Prerequisites

- Node.js 22.22.2 or later in the 22.x series, or Node.js 24.15+
- npm 12.2.3 (project version)

## Setup

```bash
npm ci
```

The root project runs ESLint 10 and TypeScript 7. The private `tools/eslint-config` workspace supplies compatible plugin peers for Next.js. Keep its TypeScript 6 compiler API isolated from the native project compiler. A strict install with `npm ci --strict-peer-deps` checks that separation.

## Development

```bash
npm run dev        # Start the dev server (interactive only — do not run in CI/headless shells)
npm run lint       # ESLint flat config
npm run typecheck  # tsc --noEmit
npm run build      # Production build — use this to verify changes
```

The verification gate before opening a pull request:

```bash
make checkall
```

The production build is a static export. Serve the contents of `out/` for a local preview.

## Testing

Run `npm test` for Vitest. The CI gate also runs lint, type checking and the static build.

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
- Before opening: run `make checkall`.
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
