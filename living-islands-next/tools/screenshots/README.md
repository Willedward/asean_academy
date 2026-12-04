# Screenshot scripts

Run on the Mac with Google Chrome. playwright-core is a dev dependency of `preview/` (run `npm install` there once);
`living-islands-next/node_modules` links to `preview/node_modules`, so these scripts find it. No scratch install needed.

- `shoot.mjs <built html> <out dir> <prefix>` (or from `preview/`: `npm run shoot -- <html> <outdir> <prefix>`): map,
  Practise, Plan, Me, Progress, Settings, after Continue, a lesson, phone map and phone Practise. It exits 1 if the page
  threw errors or a step could not be done. The old `[explorer|focus]` look argument is gone (the Look buttons were
  removed on 1 Dec 2026, A113).
- `compare.mjs`: run from a folder holding `before/` and `after/`; writes side-by-side sheets to `compare/`.

Updated 2 Dec 2026 (audit fix-up: README matched to shoot.mjs, phone Practise selector fixed).
