# Living Islands: keeping the map light

Notes for William on how the content and the heavy screens are split, so the map route stays small in the app.
(The preview is one esbuild iife file, so none of this shrinks the preview itself. It is written for the Next.js app.)

## Budget

The map route (map, island view, Today card) should stay under **350 kB gzip of JavaScript** on first load.

Measured with esbuild (minified, React included, react-dom not), importing only `screens/subject-map.tsx`:

| | raw | gzip |
|---|---|---|
| Before (5 Nov 2026) | 4,737 kB | 759 kB |
| After | 1,003 kB | 227 kB |

What is left on that path, biggest first: `art/island-art.ts` (355 kB raw, SVG strings), KaTeX (262 kB raw, through
`components/blocks.tsx`), `art/region-art.ts` (119 kB raw).

## 1. The map reads small indexes, not the content

| The map needs | It reads | Instead of |
|---|---|---|
| lesson keys and titles, first practice paper size, checkpoint size, pass mark, mock lengths | `content/course-summary.ts` (`course-summary.json`, 7 kB) | `sample-course.json` (570 kB) and `maths-bank.json` (2.5 MB) |
| English module titles, lessons, nicknames, which lessons are written | `lib/english-index.ts` (`english-index.json`, 19 kB) | `english-course.json` (750 kB) |

- Both JSON files are generated: `cd preview && node scripts/make-course-summary.mjs`. The script runs the real
  TypeScript through esbuild, so the numbers are worked out the same way the screens work them out.
- `content/course-summary.test.ts` and `lib/english-index.test.ts` fail if a JSON file no longer matches the full content.
- Lessons, practice papers and checkpoints still get the full content through `CourseSource` (the `content` prop of
  `SubjectMap`), so they don't change.
- Other files that now use the small indexes: `screens/pages/today-card.tsx`, `plan/plan-rules.ts`, `me/data.ts`,
  `me/progress-tab.tsx`, `parent/month-report.ts`, `review/session-results.ts`, `screens/mocks/mock-cards.ts`
  (the mock list on Practise, which used to import the bank to count questions).
- `sample-data.ts` writes out the sample Word chest's counts (16 met, 8 due) instead of building the chest from the
  English course. `sample-data.test.ts` checks them.

**Rule:** nothing the map imports should import `content/sample-course.ts`, `content/maths-bank.ts`,
`content/protected.ts` or `lib/english-course.ts`.

## 2. Split points (heavy layers)

`preview/lazy-layers.tsx` wraps these in `React.lazy` + `Suspense` (fallback: `components/layer-fallback.tsx`, an empty
layer with a small spinner). In the app, give each one its own route, or use `next/dynamic`:

| Layer | Module |
|---|---|
| GAT practice and mocks (with `lib/gatgen.ts`) | `screens/gat/gat-screen.tsx` |
| Parent's view | `screens/parent/parent-view.tsx` |
| Shared links (parent) | `screens/parent/shared-links-page.tsx` |
| Sign-up | `screens/signup/signup-flow.tsx` |
| Parent dashboard and billing | `screens/signup/parent-dashboard.tsx` |
| Full mocks (bring the bank and the English course) | `screens/mocks/mocks-layer.tsx` |
| Tutoring, family side | `screens/tutoring/family-tutoring.tsx` |
| Tutoring, tutor side | `screens/tutoring/tutor-dashboard.tsx` |
| Interest page, celebrations, error screens | `screens/misc/misc-demo.tsx` |

```tsx
const GatScreen = dynamic(() => import("@/living-islands/screens/gat/gat-screen").then((m) => m.GatScreen), {
  ssr: false, loading: () => <LayerFallback />,
});
```

A split only works if nothing else imports the module statically. That is why these small modules exist:
`screens/mocks/mock-cards.ts` (mock list, `parseMock`, result notes), `screens/misc/misc-demo-list.ts` (Demo menu list),
and `familyStore` is imported from `screens/signup/signup-store` (not from the `screens/signup` index).

**Next split points, not done yet:**
- `LessonScreen`, `PracticePaper` and `CheckpointScreen` are still imported statically by `screens/subject-map.tsx`,
  and they bring KaTeX with them. Load them when a lesson opens (move `AssetContext` and `newRun` out of
  `blocks.tsx` and `checkpoint-screen.tsx` first, so the map doesn't need those files).
- The island scenes in `art/island-art.ts` are needed only after zooming into an island. Load them then, or serve them
  as SVG files.
- `screens/misc/report.tsx` imports the whole bank to look up a question title. Use the API for that.

## 3. Next: load the maths bank one topic at a time

The lesson and practice screens still need `maths-bank.json` (2.5 MB, 390 kB of it SVG). In the app:

1. **Best: an API.** The practice session endpoints already choose the questions. The screen asks for one paper
   (`GET /api/v1/practice/...`) and the bank never reaches the browser. Diagrams come from `/api/v1/content-assets/...`.
2. **Or per-topic JSON chunks.** Split the bank into `content/bank/<level>-<topic>.json` (for example `1-N1.json`, about
   130 kB each on average) and load one when a lesson opens:
   ```ts
   const bank = await import(`./bank/${level}-${topic}.json`);
   ```
   Webpack makes one chunk per file. Do the same for `english-course.json` (one file per module, loaded when the
   module opens).

## 4. How to check it

```bash
npm i -D @next/bundle-analyzer
```

```js
// next.config.mjs
import bundleAnalyzer from "@next/bundle-analyzer";
const withBundleAnalyzer = bundleAnalyzer({ enabled: process.env.ANALYZE === "true" });
export default withBundleAnalyzer({ /* existing config */ });
```

```bash
ANALYZE=true npm run build   # opens client.html: look at the map route's first-load chunks
```

- `next build` also prints "First Load JS" for each route. Keep the map route under 350 kB.
- In CI, fail the build when the map route goes over 350 kB (read `.next/build-manifest.json`, or use a size-limit check).
- If a big file shows up on the map route, look for a static import from the map's path into the full content
  (see the rule in section 1).
- To check without Next: bundle a one-line entry that imports `screens/subject-map.tsx` with esbuild
  (`metafile: true`) and sort `metafile.outputs[...].inputs` by `bytesInOutput`.
