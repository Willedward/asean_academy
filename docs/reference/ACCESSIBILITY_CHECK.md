# Automatic accessibility check (axe)

`apps/web/e2e/axe-accessibility.spec.ts` scans the main pages with [axe-core](https://github.com/dequelabs/axe-core)
(through `@axe-core/playwright`, MPL 2.0) on every run of the browser tests, so it runs inside the existing
CI job `authenticated-e2e`. No new workflow.

## What it checks

- Rules tagged `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa` (WCAG 2.0 and 2.1, levels A and AA).
- Two widths: phone (390 x 844) and desktop (1440 x 900), with reduced motion on.
- Each page is scanned after it settles: network idle, no "Loading" text, fonts loaded.
  A page that answers with an error, sends the user to sign-in, or shows "Page not found" fails the test,
  so the scan always sees the real page.
- 29 pages, 58 page views:
  - Public: `/`, `/login`, `/register`, `/reading-at-home`
  - Learner: `/onboarding` (before joining), `/home` (Maths map), `/home?subject=english` (English map),
    `/home/readiness`, `/home/lessons/n1-lesson-01`, a practice session `/home/practice/[session]`,
    `/home/help`, `/home/reports`, `/home/english/mocks`, `/home/maths/mocks`
  - Parent: `/parent` before linking a child
  - Admin: `/admin`, `/admin/students`, `/admin/questions`, `/admin/reports`, `/admin/content`,
    `/admin/tutor-evaluation`, `/admin/invitations`, `/admin/audit`, `/admin/users`, `/admin/essay-feedback`,
    `/admin/operations`, `/admin/gat`, `/admin/league`, `/admin/tutor-usage`

It uses its own learner and parent (`axe.e2e@example.test`, `axe.parent.e2e@example.test` in
`services/learning_api/scripts/seed_e2e.py`), like every other spec owns its learner. The admin and public
visits only read, so the serial specs that run after it see the same database.

## Fail only on new problems

`apps/web/e2e/axe-baseline.json` lists the problems that already existed, per page, width and rule, with the
number of elements and up to 10 selectors to find them. The test fails only when:

- a page has a rule that is not in the baseline for that page and width, or
- a rule fails on more elements than the baseline allows.

Fewer elements, or a rule gone, still passes; the test prints a note (and a Playwright annotation
`axe-baseline-can-be-lowered`) saying the baseline can be lowered. A new page added to the spec has no baseline
yet, so any problem on it fails until the baseline is rewritten.

### Rewrite the baseline

After fixing problems (or knowingly accepting one), on a freshly prepared E2E database:

```bash
AXE_UPDATE_BASELINE=1 pnpm --filter @asean-academy/web exec playwright test e2e/axe-accessibility.spec.ts
```

This rewrites the entries for every page it scanned. Review the diff of `axe-baseline.json` before committing.
`AXE_DEBUG=1` also prints each page's path, heading and the checks axe could not decide (see below).

## Problems in today's baseline (28 Dec 2026)

Only one rule fails today, on 11 elements across 6 page views. Ranked:

| # | Rule (impact) | Where | Elements |
|---|---|---|---|
| 1 | `label-content-name-mismatch` (serious): a control's accessible name does not contain its visible text, so voice-control users who say what they see cannot press it | Lesson page, phone: the 4 step buttons in the lesson list (`li > .min-h-[44px]`) | 4 |
| | | Maths map and English map, phone: the "you are here" button (`button[data-here="true"]`) and the current island or module card | 2 + 2 |
| | | Practice session, phone and desktop: the `Fraction` button in the answer keypad | 1 + 1 |
| | | Onboarding, phone: the sign-out button in the header | 1 |

No colour-contrast failures were found, but axe could not decide contrast for some elements (text over
gradients, pictures or see-through layers), so those are listed as "incomplete", not passed or failed. The most
are on the maps at desktop width (about 30 elements each), the practice page (16) and the admin pages (2 to 7
each). They need a manual check; the test does not fail on them.

An automatic check finds only part of WCAG problems (keyboard order, focus, screen reader wording and meaning
still need a person). Deque's own study found automated tests catch about 57% of issues by volume
(Deque Systems, 2021, "The Automated Accessibility Coverage Report").
