# PAR Shape 2D

[![CI](https://github.com/paulrobello/par-shape-2d/actions/workflows/ci.yml/badge.svg)](https://github.com/paulrobello/par-shape-2d/actions/workflows/ci.yml)
[![Deploy to GitHub Pages](https://github.com/paulrobello/par-shape-2d/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/paulrobello/par-shape-2d/actions/workflows/deploy-pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![Version](https://img.shields.io/badge/version-0.1.0-blue.svg)](./CHANGELOG.md)

## About

PAR Shape 2D is a 2D physics puzzle game where you remove screws from stacked shapes to fill colored containers. Built with [Next.js](https://nextjs.org), TypeScript, and [Matter.js](https://brm.io/matter-js/), with a companion shape editor mode.

## Prerequisites

- **Node.js 22** (the version pinned in the deploy workflow; use `nvm`/`fnm` if your system default differs)
- **npm** (bundled with Node)

## Gameplay

> This section is for players. If you are looking for the developer quickstart, see [Development](#development).

### Getting Started

* The game displays a start screen with clear instructions on the objective and controls
* **Click or tap anywhere on the start screen to begin** - auto-start has been disabled for better user control
* The start screen provides essential gameplay information:
  - 🎯 **Objective:** Remove screws to clear all container boxes
  - 🔧 Tap screws to remove them from shapes
  - 🎨 Screws fly to matching colored containers
  - ⚠️ Blocked screws will shake - remove blocking shapes first
  - 🎯 **Smart Selection:** All screws have full touch radius with slight preference for actionable screws
  - 🏆 Fill all containers to complete the level

### Core Gameplay

* The objective is to clear all container boxes by filling them with screws of the corresponding color.
* All game rendering takes place in an HTML Canvas element.

## HUD Layout

* The top of the canvas contains a comprehensive HUD (Heads-Up Display) that includes all UI elements:
  * **Progress Bar** (Line 1): Shows current screw collection progress and percentage complete
  * **Screws Remaining** (Line 2): Displays count of screws still to be collected
  * **Level Number** (Line 3): Current level being played
  * **Current Score** (Line 4): Score for the current level
  * **Container Boxes** (Line 5): Set of up to 4 colored container boxes with 1-3 holes each
  * **Holding Holes** (Line 6): Row of 5 temporary storage holes for unmatched screws
  * **Menu Button**: Located in top-right corner for game controls
* The HUD dynamically calculates its height based on content and extends to the bottom of holding holes plus 5px margin
* After completing a level, increment the level number and reset the current level score to 0 and generate a new playing area.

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
* When all holding holes are full, the player has 5 seconds to try and free up a holding hole or they loose the game and must restart the current level.
* Screws when moving to a holding hole or container box should reserve their target hole so no other screws can move to that hole.

## Shape Area

* Below the HUD is the shape area which starts immediately after the holding holes
* The shape area is a stack of layers that contain shapes.
* Each level has 10 or more layers but only 4 are visible at a time.
* The number of layers is computed as 10 + floor((level - 1) / 3).
* 6 shapes are loaded into each layer.
* 1 to 10 screws are loaded into each shape depending on shape and size.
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

* **Screw Collection**: Smooth sine-wave easing for screw movement using ANIMATION_CONSTANTS.collection (800ms)
* **Screw Spinning**: Enhanced rotation effects during collection with constant velocity
* **Blocked Screw Feedback**: Configurable shake animation using ANIMATION_CONSTANTS.shake (300ms duration, 8 oscillations, 3px amplitude) with alternating horizontal/vertical movement
* **Haptic Integration**: HapticUtils patterns synchronized with animations for enhanced feedback
* **Progress Bar**: Smooth animated transitions with configurable easing functions from EasingFunctions
* **Container Transitions**: Professional fade in/out animations using ANIMATION_CONSTANTS.container.fadeDuration (500ms)
* **Level Completion Effects**: Spectacular burst and sparkle animation system:
  - **Duration**: ANIMATION_CONSTANTS.levelCompletion.burstDuration (5.5 seconds) - optimized to fade out before 6s overlay
  - **Burst Particles**: 25 optimized radial particles with easeOutCubic motion and single-layer glow effects
  - **Sparkle Effects**: 50 performance-optimized twinkling particles with random positioning and phase offsets
  - **Wave Text Animation**: Large green "COMPLETE" text with per-letter wave motion (48px font, 20px amplitude)
  - **Timing Phases**: Staggered fade-out (text: 4.5s, sparkles: 5.0s, burst: 5.5s) for clean overlay transition
  - **Performance**: Single-layer glow rendering and early opacity culling for smooth 60fps animation
  - **Trigger**: Automatically starts when last container box is removed
  - **Haptic Feedback**: Extended celebration pattern for level completion
* **Visual Polish**: Enhanced shadows, glows, and rounded corners throughout UI

## Graphics

* Use HTML Canvas for rendering the game.
* Layers should be rendered back to front so the transparency of shapes allows the player to see the shapes behind them.
* Shapes should be rendered with a solid border and a translucent inner area.
* Generate the shape graphics using a combination of HTML Canvas drawing functions.
* Select points on the shapes for screw holes based on the shape type and size. Draw small transparent circles with solid borders at these points to represent the screw holes.
* Screws should be rendered as small circles with a solid color and a small border. They should also have have a little x in the center to represent the screw head.

## Mobile Support

The game is mobile-first: full-viewport canvas (`100vw × 100vh`), adaptive touch with smart/container-priority screw selection, a dynamic HUD that computes its own height, and haptic feedback via `HapticUtils`. Device detection combines screen width and user agent.

See [Mobile Support](./docs/game_architecture.md) in the architecture docs for the full feature list and rendering-order notes.

## Technical Architecture

PAR Shape 2D is an event-driven system: a type-safe event bus (97 game events, 44 editor events), `BaseSystem` subclasses that communicate only through events, Matter.js physics with `poly-decomp-es`, and a shared utilities framework (`HapticUtils`, `DebugLogger`, `ANIMATION_CONSTANTS`, `UI_CONSTANTS`). It runs in two modes — physics-puzzle gameplay and a shape editor with live simulation.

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
- **R** - Restart: Restarts the current level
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
npm install          # Install dependencies
npm run lint         # ESLint (flat config)
npm run typecheck    # tsc --noEmit
npm run build        # Production build (verifies changes)
npm run dev          # Start dev server (interactive only — hangs headless shells)
```

The verification gate before opening a pull request:

```bash
npm run lint && npm run typecheck && npm run build
```

> **Note:** `npm run dev` and `npm start` open long-running servers and will hang headless/CI shells. Validate changes with `lint`, `typecheck`, and `build`. See [`CONTRIBUTING.md`](./CONTRIBUTING.md) for the full workflow.

## Deployment

The site is deployed as a static export to GitHub Pages at **[screws.pardev.net](https://screws.pardev.net)**.

- **Static export**: `next.config.ts` sets `output: 'export'`; the build emits static assets to `out/`.
- **Custom domain**: `public/CNAME` contains `screws.pardev.net`.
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
