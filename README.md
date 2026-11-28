# Eva’s wishlist

A static, English-language personal wishlist with four champagne glass collections. The initial catalogue includes Eva’s 16 confirmed selections. The browser loads local images, fonts, scripts, and JSON. There are no analytics, accounts, runtime API calls to vendors, or runtime package dependencies.

## Run locally

Use Node.js 20 or newer for the build. The preview command uses Python 3.

```sh
npm run build
npm run preview
```

Open port 4173. Rebuild after editing a source file. The preview serves the generated `dist/` directory. Build failures preserve the last successful output.

## Edit the catalogue

1. Edit a collection JSON array in `data/`. Keep stable product IDs across exports so the same product can move between its preview and expanded positions.
2. Set `status` to `Confirmed` for approved selections. Keep private discovery notes in the ignored `private/` directory. Neither those notes nor research and QA files are copied into the public site.
3. Provide the product name, description, indicative EUR price, interest, HTTPS shopping URL, descriptive link label, and a short configuration note. Store a newly checked price as a numeric `verifiedPrice`, and record the source, date and configuration in the source manifest. The UI derives Dream, Premium, Nice, Okay and Petit extra from the displayed price. Interest is independent.
4. Place verified product photographs in `assets/products/`. Add their relative path as `imageAsset`, a descriptive `imageAlt`, and an `imageKind` of `cutout` or `lifestyle`. Record source, permission, edits, output, and verification in the matching file under `sources/`. The initial unbranded examples are marked illustrative.
5. Set `imageRendering.scale`, `offsetX`, `offsetY`, `padding`, `shadowOpacity` and `shadowBlur` for cutouts. Offsets and padding use percentages. Lifestyle and editorial photographs accept percentage `objectPosition` such as `50% 40%`. Review the actual tile and the expanded view on a phone-width viewport.
6. Mark featured entries with `featured: true`. Four entries render in this order: upper left large, upper right small, lower right large, lower left small. Two entries use equal columns. Other counts use an adaptive grid. Additional items appear below the featured gallery.
7. Add or reorder collections in `data/collections.json`. Each references its own JSON file and defines a title, filter label and icon. Quiz exports conforming to these data fields can replace a collection file directly.
8. Run the build and inspect the updated category. When `imageAsset` is empty, an optional `editorialAsset` and `editorialAlt` show a labelled material study. Supplying the verified product asset automatically takes precedence.

## Optics and motion

`optics.js` paints a shared atmospheric light field. Visible lenses resample its edges with increasing displacement towards the rim. CSS layers add specular highlights, inner edges and touch lighting. Raster work is bounded to visible panels and invalidated on resize or scroll. The effect models the atmospheric layer. It does not refract the complete document or the product pixels. Modern browsers use native superellipse corners, with measured continuous paths on the hero and previews on older engines.

`gallery.js` measures closed previews and expanded art surfaces. The interactive dialog animates shared copies between those rectangles with an outward arc and a sampled damped spring. A close request reverses an in-progress flight. The gallery manages browser history, background scroll lock, inert links during transitions, focus restoration and reduced motion. The browser handles scrolling.

## Deployment

Import this separate repository into a new Vercel project. The checked-in `vercel.json` builds with `npm run build` and publishes only `dist/`. Vercel’s `VERCEL_PROJECT_PRODUCTION_URL` generates absolute sharing and canonical URLs. For a custom production domain set `SITE_URL` to its full HTTPS origin. Preview and development builds without a production hostname use a local sharing image. The site requires no runtime secrets. Set production access to public for recipients without Vercel accounts.

## Review material

- `docs/research.md` records the reference audit and code investigated.
- `sources/` records image provenance, interim artwork and outstanding checks.
- `docs/qa/` contains screenshot evidence, captures, browser results and retailer response details.
- `scripts/qa.py` exercises the built site in Playwright Chromium. It uses Python Playwright, Pillow, Chromium and ffmpeg as development tools.
- `docs/delivery.md` records release status and open product decisions.
