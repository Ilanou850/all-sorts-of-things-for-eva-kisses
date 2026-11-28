# Collection motion and browser review

The review used the local production build, the actual four collections, and their local image assets. The two Chromium recordings show a continuous press, expansion, open collection, close action and return. The accompanying frame sheets sample the compositor output from those same recordings.

| Recording | Sampled frames | Viewport |
| --- | --- | --- |
| [Beauty opening and closing](gallery-mobile.mp4) | [Mobile frame sheet](gallery-mobile-frames.webp) | 390 × 844 |
| [Home opening and closing](gallery-desktop.mp4) | [Desktop frame sheet](gallery-desktop-frames.webp) | 1280 × 850 |

## Visual corrections

The first recordings showed a duplicate thumbnail underneath the returning tile near the end of the transition. The thumbnail now stays hidden while its moving copy is on screen. The revised desktop paths separate vertically according to the previews’ original positions. The close control remains above the moving tiles.

A WebKit preview can have a clipping path measured for its closed dimensions. The moving copy releases that path as its shape expands. The flight uses a single copy of each photograph with object-fit sizing. Inspection of the second set of recordings covered the press, intermediate positions, gallery alignment and reverse landing.

## Interaction validation

- Chromium 156 exercised a close during opening, browser Back and Forward, Escape, category changes, viewport rotation, reduced motion and restoration of focus and page scroll. The expanded product region stayed inert during motion. The additional items became available in the open gallery.
- WebKitGTK 2.54.3 exercised all four collections at 375 × 812, 390 × 844, 430 × 932, 768 × 1024 and 1280 × 900. A sized browsing frame gave the engine exact mobile viewports below the desktop browser’s minimum window width. Each opening loaded its images and focused Close. Closing after scrolling returned focus and page position to the original button. Document and dialog widths stayed within each tested viewport.
- Top-level WebKitGTK sessions also exercised Back, Forward and Close at tablet and desktop sizes, plus reversal immediately after opening.
- [WebKit mobile capture](webkit-390-beauty.webp) and [WebKit desktop capture](webkit-1280-home.webp) show the reviewed expanded galleries.

These runs used desktop Linux browser engines. Physical iPhone Safari, hardware GPU frame pacing, and iOS browser chrome or safe-area changes require device testing. The recordings were made on the local build. Public deployment verification is tracked separately.
