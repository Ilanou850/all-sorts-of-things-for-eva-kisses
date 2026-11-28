# Browser and visual review

The production build was served locally and tested with Chromium 156. The suite visited each collection at 375 × 812, 390 × 844, 430 × 932, 820 × 1180 and 1440 × 900. All 16 confirmed entries rendered at each size. Every referenced product image decoded. The document and open galleries stayed within the viewport.

| Check | Result |
| --- | --- |
| Closed collections | Single button per collection, zero nested retailer links |
| Open collections | All 16 photo links exposed their intended catalogue URL and opened a separate tab in Chromium |
| Filters | Each filter revealed the matching collection, and All restored the four collections |
| Mobile geometry | Containers measured 91% of viewport width. Title bars matched the container width with a 6 px gap. Tall cells occupied 70.5–70.6% of their column's filled height |
| Navigation | Enter opened the focused collection, Escape returned focus, browser back/forward reopened or closed the gallery, and immediate closure during expansion recovered |
| Touch scrolling | CDP touch swipes scrolled the page and gallery independently. The measured page scroll offset was 623 px before opening and 623 px after closing |
| Sharing | Native, clipboard, and manual-copy branches exercised with controlled browser APIs. Local social preview returned image content |
| Motion preference | Reduced motion opened directly into navigable content with zero flying tiles |
| Reliability | No captured uncaught JavaScript errors or failing local resources in the viewport suite |

The new-tab test intercepted external navigation after the browser created each tab. It checks click behavior and destination selection. Separate network attempts to reach the retailers were denied at the proxy, so they provide no confirmation of live prices, stock, or destination content. [Shopping network results](shopping-links.json)

## Visual corrections

Inspection covered the homepage, four expanded collections on mobile and desktop, all 16 product frames, and intermediate opening and closing frames. The first mobile pass showed the Comfort filter isolated on a second row. The final layout places all five filters on one row. On desktop the two-item Comfort gallery initially gave so much height to its images that their captions fell below the first screen. Capping their height brought the item names, prices, and shopping links into view. [Mobile overview](review-390.webp) · [Desktop overview](review-1440.webp) · [Product frames](all-product-frames.webp)

axe-core 4.14.1 initially flagged the accessible names on all four collection buttons because each name omitted visible text. The revised buttons derive their names from their visible content, with the category supplied as a description. The final axe checks reported zero violations for the tested WCAG A/AA rules on the homepage and all four galleries. [Accessibility results](axe-results.json)

The translucency and gradient backgrounds required a separate contrast check. Paired screenshots with and without text provided the rendered surface behind each sampled label. The initial footer measured as low as 4.07:1. Darkening its text fixed that result. On the 390 px viewport, all 293 final text samples met the size-dependent threshold. The minimum observed large-heading ratio was 4.36:1 against a 3:1 requirement. The minimum observed normal-text ratio was 4.62:1 against a 4.5:1 requirement. [Pixel sampling results](contrast-samples.json)

The recording preserves actual Chromium compositor frames and their capture times. During expansion the source tile grows while its neighboring tiles diverge, and product information appears after movement is underway. Closing returns the images to the compact layout. Focus rings remain visible for keyboard interaction. Screenshot capture and emulation do not measure physical iPhone frame pacing, haptics or native-share-sheet behavior. [Opening and closing recording](collection-transition.mp4) · [Input results](touch-results.json)

## Outstanding validation

The catalogue has eleven material studies for entries awaiting licensed product-specific photographs, three illustrative unbranded objects, and two lifestyle scenes. These assets were reviewed for presentation. Exact branded product silhouettes and their manufacturer configurations are still unverified. Desktop WebKitGTK provides a second rendering engine, with separate evidence in this folder. Physical iPhone Safari, live WhatsApp previews, and a public Vercel deployment require separate verification.
