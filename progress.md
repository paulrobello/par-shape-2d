Original prompt: do a full ui / ux evaluation of the game and its editor and look for ergonomics and friction issues and fix them

Follow-up: the overall ui could be made to look better as well

Additional scope included current package releases and fixes for bugs found during the evaluation.

## Baseline
- A fresh production build at e174f76 left a 74px drawing canvas on a 390px phone. Tools, file actions and simulation controls ran off screen, and two instruction boxes obscured the canvas.
- On a 1366 × 768 desktop, the toolbar occupied 173px and Space scrolled the game 25px while pausing. The phone pause message clipped on both sides.
- Start, retry and continue relied on unlabeled canvas or full-screen clicks. The game and editor lacked navigation between them.

## Changes and verification
- Replaced the title and result screens, moved status to an accessible HUD and kept the board inside the viewport. Confirmed Space no longer scrolls, and tested level 2 advancement and retry using debug controls.
- The phone drawing surface now spans 390px. Desktop tests exercised a JSON fixture, property changes, deleting and adding a screw, saving, reopening and canceling New.
- Upgraded Next, React, Tailwind, Vitest and all other root packages. TypeScript 7 and ESLint 10 run at the root. The private lint workspace supplies older peers needed by the Next plugins.

- The level counter includes every generated layer. The timer freezes on pause, including while rotating a phone or leaving the tab. Keyboard selection and touch both operate on screws attached to visible shapes.
- Chromium checks covered both themes, a short 1000 × 380 desktop window, phone safe areas, portrait and landscape, and widths from 320 to 1366 pixels. All five shape tools completed, saved and ran in simulation. History Back prompted before losing unsaved edits.
- The project gate passed 365 tests, lint, type checking and a static export of both routes. Browser checks used hardware rendering and emulated touch. Completion and advancement were exercised with the debug win trigger. A normal play session exercised scoring and game over.
- The subsequent pass removed the ignored frame-ancestors directive from HTML. It would require a response header to enforce framing restrictions. The cloud save client adds the exact game-save service origin to connect-src.
- A 300-unit drop took 34 fixed steps after tuning, down from 47. A 45-degree pivot took 26 steps, down from 38. The paused game and editor each produced zero canvas fills and strokes over 60 frames, down from 22,140 and 38,580 on the same scenes.
- The launch kit includes the icon generator, per-route social cards, install entry, version notice and SEO. Cloud saves sync level checkpoints after opt-in. The launch and cloud browser checks use isolated contexts. Physical-device install and restore between two devices with a real Google account remain unverified.

## Game audio
- Added the Suno instrumental Little Brass Workshop and six ElevenLabs effects. The [audio record](docs/audio/README.md) covers mastering, usage and review status.
- Verified screw release, landing, blocked taps and a full tray on a generated board. Debug win and loss triggers exercised each result sound. Tested keyboard and emulated touch, persisted levels, missing and corrupt files, three loop boundaries, and a browser without Web Audio.

## Level completion
- The gear medal assembles above the score and settles into the result screen. The controls unlock after 1.6 seconds. Reduced motion skips the animation and wait.
- A full touch playthrough uncovered two reports of the same filled tray on overflow transfers. The tray manager now owns the transfer placement event. Replaying Level 1 confirmed 119 distinct screws, 43 filled trays, 1,190 points, one win chime and the correct Level 2 checkpoint.
- Desktop, short-window and phone checks cover control visibility, advancement, reduced motion and result overflow. The audio and cloud browser checks also passed.

## Progression rebalance
- Replaced the original unbounded layer formula with six bands. The first three touch boards went from 116, 139 and 121 screws at 390 × 844 to 33, 42 and 48. Every tenth level is a challenge and the next board has an easier opening.
- Tray initialization runs once after generation. Checked 22 levels on desktop and touch with restart verification, including the previous event failure boundary and the final level. Levels 10 and 11 opened with one and four immediately fillable trays respectively on both layouts.
- Automated matching-first touch play cleared Levels 1, 2, 3, 10, 11, 20 and 1,000 in development. This is a sample of playability, not a human difficulty rating. The last checkpoint supports practice replay and passed the simulated cloud sync and reload check.
