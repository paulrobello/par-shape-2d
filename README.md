# Screw Sort

[![CI](https://github.com/paulrobello/screw-sort/actions/workflows/ci.yml/badge.svg)](https://github.com/paulrobello/screw-sort/actions/workflows/ci.yml)
[![Deploy to GitHub Pages](https://github.com/paulrobello/screw-sort/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/paulrobello/screw-sort/actions/workflows/deploy-pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![Version](https://img.shields.io/badge/version-0.1.0-blue.svg)](./CHANGELOG.md)

## About

Screw Sort is a 2D physics puzzle game where you remove screws from stacked shapes to fill colored containers. Built with [Next.js](https://nextjs.org), TypeScript, and [Matter.js](https://brm.io/matter-js/), with a companion shape editor mode.

## Prerequisites

Use Node.js 22.22.2 or later in the 22.x series, or Node.js 24.15+ with npm 12.2.3. See [Contributing](./CONTRIBUTING.md) for the lint workspace and installation details.

## Gameplay

Choose **Play** or press Enter or Space. Remove exposed screws by clicking or tapping them. With a keyboard, use the arrow keys to cycle through exposed screws and Enter to remove the selected one. A ring marks the selection. If a screw shakes, clear the shape above it first.

The game sends screws to matching trays. Each tray holds up to three screws. An unmatched screw waits in one of five spare slots. When all five fill, match a tray within five seconds to free a slot. Pause stops the countdown.

Choose **Pause** or press Space or Escape. Resume continues the puzzle. **Restart level** or R regenerates the current board and preserves the points from completed levels. Choose **Try again** after losing or **Next level** after winning.

## Level progression

Levels 1–3 begin with five colors and at least two trays you can fill from exposed screws. Challenge levels come every ten levels. Look for the first complete trio, then remove the plates covering your next match. The following level gives you more matches up front. The four trays, five spare slots and five-second countdown stay the same.

| Levels | Layers | Colors | Target screws |
| --- | ---: | ---: | ---: |
| 1–3 | 3–4 | 5 | 33, 42, 48 |
| 4–10 | 5–6 | 6 | 57–78 |
| 11–20 | 7–8 | 7 | 81–108 |
| 21–40 | 9–10 | 8 | 105–138 |
| 41–75 | 11–12 | 9 | 132–165 |
| 76–1,000 | 12–15 | 9 | 150–195 |

The level number seeds the layout. Exact shape placement and available screw positions depend on the screen. When space is tight the board uses fewer screws to avoid crowding.

## Music and effects

Choose **Sound** from the title, pause or result screen to set music and effects levels independently. **Preview sound** plays a sample while you adjust the mix. Mute either channel to keep its volume setting for later. Your choices stay on this device. The editor is silent.

See [Game audio](docs/audio/README.md) for the original recordings, processing and browser checks.

## Saving progress

A win saves the next unlocked level and banked points on this device. Completing Level 1,000 saves the final score and unlocks practice replays without adding more points. Play starts a fresh board at that level. Partly cleared boards and editor JSON files stay out of the checkpoint.

On [the public game](https://screw-sort.pardev.net/), choose **Cloud saves** on the title or pause screen, then **Sign in with Google** using a verified email. Guest play sends no save requests. At first connection, review both copies and choose what to keep. **Load cloud save** previews the remote progress before you replace anything. A device recovery copy is kept before a restore.

Signing out leaves both copies in place and can sign you out of other games on the same service. **Delete cloud save** requires separate confirmation and removes the online copy and its history. The device save remains.

## HUD Layout

The top row shows the level, current score and Pause button. The progress bar and screw count cover all layers. The score updates when a tray fills and progress updates when the tray leaves the board. Trays and spare slots sit above the puzzle.

## Shape editor

Open **Shape editor** from the game or go to `/editor/`. Choose Circle or Polygon and place its center and radius. Rectangle takes two opposite corners. Capsule takes two endpoints and a thickness. For Path, place at least three points and select the first point to close it. Cancel or Escape abandons the current drawing.

Select mode lets you add or remove screws on the shape. Manual placements are saved as custom positions. Edit dimensions, placement and grid settings in **Properties**, available from the sliders button on narrow screens. **Run** tests the shape with physics. Pause and resume keep the same simulation. Reset simulation returns to editing.

**Open** accepts a shape JSON file. You can also drop a file on the workspace. **Save** downloads JSON and **Copy** copies it to the clipboard.

## Container Boxes

* Container boxes are positioned in the HUD area and serve as collection targets for screws
* The number of holes in each container box is determined by the number of screws remaining of the corresponding color in all shapes (across all layers, visible or not) and holding holes, up to 3 holes maximum.
* Each container box has a color and is associated with a specific screw color.
* When a screw is removed, it flies to the container box that matches its color, that has an empty hole and has the most holes filled.
* When a container box is full, it should fade out over 500ms (0.5 seconds). 
* Each screw removed with the container box adds to the screw progress tracking and adds to the current level score. If the level is completed, the score is added to the game total score.
* When a container box is removed a new container box if needed should fade in at the same position with color selected from screw colors that are in visible shapes or holding holes only.

## Holding Holes

* Holding holes are located in the HUD area below container boxes
* Row of 5 empty holding holes that are used to hold screws that get removed from shapes but do not match any of the container boxes.
* When a new container box is added, if any screws are in the holding holes, they should be moved to the new container box if it has an empty hole that matches their color.
* When all holding holes are full, the player has 5 seconds to try and free up a holding hole or they lose the game and must restart the current level.
* Screws when moving to a holding hole or container box should reserve their target hole so no other screws can move to that hole.

## Shape Area

* Below the HUD is the shape area which starts immediately after the holding holes
* The shape area is a stack of layers that contain shapes.
* Up to four layers are visible at a time. The [level curve](src/game/utils/Progression.ts) sets the total.
* Each layer attempts to place six shapes. Each shape has one to six screws, subject to its mounting rules.
* Shapes physics only interact with the layer they are in.
* The screws in the shape should not overlap with each other or the edge of the shape itself. Use appropriate margins from the edge of the shape or other screws for optimal placement.
* When all screws are removed from a shape, it is allowed to fall from the screen and is removed from the layer once off-screen.
* All shapes in a layer should have the same tint to indicate they are part of the same layer.
* Shapes should have a solid border with a translucent inner area to allow the player to see the shapes behind them.
* Shapes use the 8-value `ShapeType` union (`src/types/game.ts`): `rectangle`, `circle`, `polygon`, `capsule`, `arrow`, `chevron`, `star`, `horseshoe`. Triangle, square, pentagon, hexagon, heptagon, and octagon are all `polygon` differentiated by a `sides` property (3, 4, 5, 6, 7, 8 respectively). `horseshoe` is defined but currently disabled.
* Shapes when placed in the layer should not overlap.
* A screw can not be removed if it is blocked by a shape in a layer that is visually in front of its layer, using precise geometric collision detection.
* Screws from any visible layer can be removed as long as they are not blocked.
* Screws should be randomly colored but must be one of the following colors: pink, red, green, blue, light blue, yellow, purple, orange, or brown.
* If a blocked screw is clicked, it should shake to indicate it cannot be removed.
* When all shapes are removed from a layer, if there are any more layers remaining the next layer should fade in and the player can continue removing screws from shapes.
* All layers should be generated at start of the level so the total number of screws and number of each color of screw in the level is known.

## Physics

* This project uses [Matter.js](https://brm.io/matter-js/) for physics simulation.
* Read the docs located in `./docs/MatterJs_docs` to fully understand how to use the physics engine.
* Shapes are rigid bodies with low friction and can collide with each other in their layer.
* Screws are constraints that are attached to the shapes and can be removed by the player.
* Screws should only interact with the shape they are attached to.
* If a shapes only has one screw in it, the shape is allowed rotate around the screw.

## Animation

* **Screw Collection**: Smooth sine-wave easing for screw movement using ANIMATION_CONSTANTS.collection (520ms)
* **Screw Spinning**: Enhanced rotation effects during collection with constant velocity
* **Blocked Screw Feedback**: Configurable shake animation using ANIMATION_CONSTANTS.shake (300ms duration, 8 oscillations, 3px amplitude) with alternating horizontal/vertical movement
* **Haptic Integration**: HapticUtils patterns synchronized with animations for enhanced feedback
* **Progress Bar**: CSS width transitions with reduced-motion support
* **Container Transitions**: Professional fade in/out animations using ANIMATION_CONSTANTS.container.fadeDuration (500ms)
* **Level completion**. A winged gear medal assembles to the win chime as your level and total scores count up. Choose **Next level** after 1.6 seconds. With reduced motion enabled, the final result and controls appear immediately.
* **Visual Polish**: Enhanced shadows, glows, and rounded corners throughout UI

## Graphics

* Use HTML Canvas for rendering the game.
* Layers should be rendered back to front so the transparency of shapes allows the player to see the shapes behind them.
* Shapes should be rendered with a solid border and a translucent inner area.
* Generate the shape graphics using a combination of HTML Canvas drawing functions.
* Select points on the shapes for screw holes based on the shape type and size. Draw small transparent circles with solid borders at these points to represent the screw holes.
* Screws should be rendered as small circles with a solid color and a small border. They should also have have a little x in the center to represent the screw head.

## Mobile Support

The portrait board fits the available viewport inside device safe areas. The canvas backing resolution scales with device pixel ratio up to 2×. A touch near multiple screws favors an exposed screw when distances are close.

See [Mobile Support](./docs/game_architecture.md) in the architecture docs for the full feature list and rendering-order notes.

## Technical Architecture

Screw Sort is an event-driven system: a type-safe event bus (97 game events, 44 editor events), `BaseSystem` subclasses that communicate only through events, Matter.js physics with `poly-decomp-es`, and a shared utilities framework (`HapticUtils`, `DebugLogger`, `ANIMATION_CONSTANTS`, `UI_CONSTANTS`). It runs in two modes — physics-puzzle gameplay and a shape editor with live simulation.

For the full system breakdown, components, and data flow, see [`docs/game_architecture.md`](./docs/game_architecture.md). Event catalogs live in [`docs/game_event_flows.md`](./docs/game_event_flows.md) (game) and [`docs/editor_event_flows.md`](./docs/editor_event_flows.md) (editor).


## Debug Mode

Debug mode provides developers with testing tools and visual feedback:

### Enabling Debug Mode
- Press **D** to toggle debug mode on/off
- Debug mode shows additional information in the debug panel
- Debug instructions appear in the pause menu when enabled

### Debug Keys (only work when debug mode is enabled)
- **C** - Complete Level: Triggers the level completion sequence immediately  
- **G** - Game Over: Triggers the game over sequence
- **Shift + Click** - Force Screw Removal: Bypasses collision detection to remove any screw

### Debug Features
- Visual debug panel showing game state information
- Collision detection bypass for testing
- Event flow logging (when enabled in DEBUG_CONFIG)
- Level completion effects logging (DEBUG_CONFIG.logLevelCompletionEffects)
- Performance monitoring and metrics
- Comprehensive debug flags for all system components

## Development

```bash
npm ci               # Install locked dependencies
npm run lint         # ESLint (flat config)
npm run typecheck    # tsc --noEmit
npm run build        # Production build (verifies changes)
npm run dev          # Start dev server (interactive only — hangs headless shells)
```

The verification gate before opening a pull request:

```bash
make checkall        # Lint, typecheck, export and run Vitest
```

Serve `out/` with a static server to preview the production build. See [Contributing](./CONTRIBUTING.md).

## App icons and link previews

The game and editor have separate canonical URLs, share images and structured data. The install manifest points to the game and includes an editor shortcut. The app checks for releases and offers **Reload** or **Later** without interrupting play. Installing the app still requires a connection.

Run `npm run icons` with librsvg installed to regenerate the ICO and PNG files from `public/favicon.svg`. For new share cards, run `npm run build` and `npm run share-images` with Playwright Chromium installed on a GPU host. Set `CHROMIUM_PATH` to use an existing Chromium binary. Rebuild to include the new images in `out/` and run `node scripts/verify-launch.mjs` for the browser checks.

## Checking progression

After building, run `node scripts/verify-progression.mjs` to check desktop and touch layouts, opening matches, level budgets and restarts.

## Checking the win animation

After a production build, run `node scripts/verify-victory.mjs` with Playwright Chromium to exercise the result screen, reduced motion, keyboard and touch advancement, and the checkpoint during the celebration. The script uses isolated local previews.

## Checking cloud saves

After a production build, run `node scripts/verify-cloud.mjs` with the same Playwright setup as the launch checks. This test serves the export inside isolated contexts and intercepts all authentication and storage requests. It never uses a live account.

## Deployment

The site is deployed as a static export to GitHub Pages at **[screw-sort.pardev.net](https://screw-sort.pardev.net)**.

- **Static export**: `next.config.ts` sets `output: 'export'`; the build emits static assets to `out/`.
- **Custom domain**: `public/CNAME` contains `screw-sort.pardev.net`.
- **Deploy workflow**: `.github/workflows/deploy-pages.yml` runs on pushes to `main`. It installs with `npm ci` on Node 22, runs `npm run build`, uploads `./out` as the Pages artifact, and deploys via the official `actions/deploy-pages` action.
- **basePath**: the build currently serves from the repository root (no `basePath` prefix). If the Pages configuration changes, update `next.config.ts` accordingly.

Environment variables: the project reads no required runtime environment variables for the build or deploy.

## Repository Notes

- `docs/MatterJs_docs/` is vendored upstream Matter.js reference material, not maintained project documentation. Treat it as read-only.
- `prompts/`, `claude_scratch/`, and `todos.md` are scratch/admin workspace and are not part of the application or its documentation.

## More Information

- [`CLAUDE.md`](./CLAUDE.md) — canonical project overview and doc index
- [`AGENTS.md`](./AGENTS.md) — agent-facing build, style, and workflow reference
- [`docs/`](./docs) — architecture and event-flow documentation (start with `docs/game_architecture.md`)
- [`CHANGELOG.md`](./CHANGELOG.md) — notable changes per release
- [`CONTRIBUTING.md`](./CONTRIBUTING.md) — contribution workflow

## License

[MIT](./LICENSE) © Paul Robello

## Previous address

The [old game address](https://screws.pardev.net/) redirects to Screw Sort, including editor links and query strings. The separate Cloudflare Pages project `screw-sort-legacy` serves [legacy/](legacy/) on the previous host. Only its `/progress` route serves a migration page. Keep this deployment separate from the GitHub Pages export.

When the new address has no checkpoint, the game attempts to copy local progress and audio settings from the old origin in the same browser. It leaves the original intact. Browser storage restrictions can prevent the import. Players who opted into cloud saves can sign in again and choose **Load cloud save**. The database, game slot and storage keys retain their original identifiers for compatibility. Run `node scripts/verify-migration.mjs` after building to test this with isolated browser storage.
