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
- Chromium still reports the existing frame-ancestors meta policy warning. No security configuration changed. Physical-device ergonomics remain unverified.
