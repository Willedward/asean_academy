# Phone speed check: landing page and first lesson (1 Jan 2027)

Measured on a laptop with a local production build (`pnpm build && pnpm start`, landing page and free lesson switched
on with `ASEAN_ACADEMY_WAITLIST_ENABLED=true` and `ASEAN_ACADEMY_TRY_LESSON_ENABLED=true`). The live site was not
used. Lighthouse 12, mobile preset, simulated slow 4G and a 4x slower CPU (a mid-range Android phone on mobile data).
Two runs per page. The first lesson is the free lesson at `/try`, because the signed-in lesson pages need an account
and the API.

## Results

| Page | | Score | LCP | FCP | TBT | CLS | Transfer |
|---|---|---|---|---|---|---|---|
| `/` | before | 49 / 81 | 4.6 s / 4.4 s | 1.7 s | 4,592 ms (cold) / 193 ms | 0 | 532 KB |
| `/` | after | 84 / 84 | 4.3 s / 4.3 s | 1.8 s | 71 / 84 ms | 0 | 535 KB |
| `/join` | before | 74 / 79 | 4.6 s / 4.4 s | 2.7 s / 1.7 s | 261 / 277 ms | 0 | 515 KB |
| `/join` | after | 84 / 84 | 4.3 s / 4.3 s | 1.8 s | 86 / 86 ms | 0 | 518 KB |
| `/try` | before | 86 / 87 | 4.1 s | 1.5 s | 48 ms | 0 | 496 KB |
| `/try` | after | 87 / 87 | 4.1 s | 1.5 s | 47 ms | 0 | 498 KB |

The largest paint on the landing page as actually seen in the browser (not simulated) moved from 368 ms to 189 ms:
it now happens in the first paint. Lighthouse's simulated LCP stays near 4.3 s because it counts every file the page
asks for before that paint (fonts, styles, scripts), which did not shrink.

First-load files per route (gzip, counted from the page's own script and style tags):

| Route | JS before | JS after | CSS before | CSS after |
|---|---|---|---|---|
| `/` | 256 KB | 256 KB | 56 KB | 57 KB |
| `/join` | 242 KB | 242 KB | 56 KB | 57 KB |
| `/try` | 279 KB | 279 KB | 51 KB | 52 KB |
| `/login` | 187 KB | 187 KB | 48 KB | 44 KB |

## What was slow and what changed

1. **Phones switched layout after the scripts loaded.** The landing page was always drawn on the server with the
   desktop layout, then swapped to the phone layout once the JavaScript had run. On a phone the headline was only
   shown in its final form after all the scripts loaded, and the whole page was drawn twice. Now the server
   guesses "phone" from the browser's headers (`Sec-CH-UA-Mobile: ?1` or "Mobi" in the user agent, so Android and
   iPhone phones, not tablets) and draws the phone layout straight away. The page still measures its own width after
   loading, as before, so a wrong guess corrects itself. Files: `app/join/landing.ts` (`guessDevice`),
   `app/page.tsx`, `app/join/page.tsx`, `app/join/join-page.tsx`, `living-islands/lib/viewport.ts`.
   Result: blocking time on the landing page down from about 190 to 280 ms to 70 to 90 ms; real first paint is the
   final page.
2. **Every page preloaded both Fraunces faces (about 150 KB).** The root layout's maths styles (KaTeX) were bundled
   into the same style file as the landing page fonts, and the root error and not-found pages imported the
   preloading font, so every route, including ones with no Fraunces at all, told phones to download both faces.
   The KaTeX styles now come with the component that draws maths (`components/math-content.tsx`), and the root
   error and not-found pages use a non-preloading copy of the same font (`app/join/fonts-no-preload.ts`). Routes
   such as `/learn` and `/register` no longer preload Fraunces; `/login` CSS is 4 KB smaller. The landing page and
   `/try` keep their preloads, because they show Fraunces (italic included on the landing page) above the fold.

Looks are unchanged: same fonts, same layout after loading, no content changes. A phone (Pixel 5) and a desktop
browser both load the landing page with no console or hydration errors.

## Checked and left alone

- Fraunces font files are already a Latin subset (222 characters). Narrowing the weight range saves only 8%, and a
  plain-ASCII subset would risk accented names. Not worth the risk.
- The founder photo is lazy-loaded and only 16 KB.
- `/try` still preloads the italic face it does not use, because the build tool (Turbopack) puts the KaTeX styles
  and the font declaration in one shared file. Fixing that needs the font moved out of the shared file for every
  page that uses it, which is a bigger change.

## Next, if wanted

- The signed-in lesson pages (`/home/...`) use the same measured layout (`route-shell.tsx`, `live-shell.tsx`) and
  likely have the same desktop-then-phone switch. The same `initial` guess can be passed there; needs a signed-in
  test to measure.
- The landing page's own script (about 45 KB gzip) could have its lower sections loaded later, which would lower
  the simulated LCP.
