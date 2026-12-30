# MacroBowl — Fast-Casual Nutrition Calculator

A strongly-typed **TypeScript + Vite** nutrition calculator for **7 customizable fast-casual chains**, built as a static site ready for **GitHub Pages** (no backend server required; all nutrition JSON data is bundled at build time and emitted to `dist/data/` for direct JSON links).

## Included Chains

- **Chipotle** — [data/chipotle.json](data/chipotle.json) · [Chipotle Nutrition Calculator](https://www.chipotle.com/nutrition-calculator) & [Allergens](https://www.chipotle.com/allergens)
- **Sweetgreen** — [data/sweetgreen.json](data/sweetgreen.json) · [Sweetgreen Nutritional Overview PDF (P5 2024)](https://assets.ctfassets.net/eum7w7yri3zr/7qzNkzyPBQBya7k1CdhWqg/09492fe3cff02335d09d4a552136eff3/Nutrition_Overview_P5_24__1_.pdf)
- **Just Salad** — [data/justsalad.json](data/justsalad.json) · [Just Salad Nutrition & Allergen Guide PDF (June 2026)](https://www.justsalad.com/documents/Just_Salad_Allergen_Guide_JUN26-C.pdf)
- **CAVA** — [data/cava.json](data/cava.json) · [CAVA Nutrition & Allergen Guide PDF (2026 Standard Menu)](https://assets.ctfassets.net/kugm9fp9ib18/Ki4gri5pvT2rtPcjBQPjR/5c435502ed8a9c07d54e8eb8af7ce1cf/KT5_26_AN_STND_RECAN11148_DIGITAL.pdf)
- **Chopt** — [data/chopt.json](data/chopt.json) · [Chopt Nutrition & Allergen Guide PDF (Fall 2026)](https://assets.choptsalad.com/pdfs/web/chopt_nutrition_allergen_guide.pdf)
- **Subway** — [data/subway.json](data/subway.json) · [Subway U.S. Nutrition Information PDF (October 2026)](https://media.subway.com/dam/urn:aaid:aem:f20a4541-8c88-496b-940d-4aa8318cae26/original/as/us-nutrition-en.pdf)
- **DIG** — [data/dig.json](data/dig.json) · [DIG Fall 2026 Nutrition PDF (Nov 26, 2026)](https://storyblok.pleinaircdn.com/f/274373/ca20df3fc4/dig-nutrition-fall-2026.pdf)

## Local Development & Build

```bash
npm install
npm run dev        # local dev server
npm run typecheck  # strict TypeScript check (tsc --noEmit)
npm run build      # typecheck + static production bundle in dist/
npm run preview    # preview dist/ locally
```

## Deploy to GitHub Pages

A GitHub Actions workflow is included at [.github/workflows/deploy.yml](.github/workflows/deploy.yml).

1. Push this folder to a GitHub repository (`main` branch).
2. In your repository settings, go to **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. Every push to `main` automatically runs `npm run build` (strict typecheck + Vite build with `base: './'`) and deploys `dist/` to GitHub Pages.

## Project Structure

- `data/*.json` — Single source of truth for all 7 restaurant menus & official source metadata
- `src/types.ts` — Strict TypeScript interfaces & union types
- `src/data.ts` — Typed brand registry importing `data/*.json` directly
- `src/utils.ts` — Pure nutrition math, FDA `%DV`, macro swaps, and formatting helpers
- `src/icons.ts` — Inline SVG icons
- `src/styles.css` — Design system & dark mode theme
- `src/main.ts` — UI controller & event bindings
- `vite.config.ts` — `base: './'` for GitHub Pages subpath hosting + JSON asset copy plugin
