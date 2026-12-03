# Priority 17 — targeted navigation and accessibility improvements

Implemented locally after Priority 16 (`f0c63bde`). This addresses specific
navigation issues, not a complete accessibility audit or hosted release acceptance.

## Changes

- The live learner shell now offers a labelled, keyboard-focusable sign-out button
  in its mobile header, using the existing POST sign-out route. The desktop account
  action remains available. The mobile button is also present on focused-work
  screens; it has no effect on the server's existing session/autosave rules.
- Established learner pages using `LearnerHeader` have a visible-on-focus skip link
  to a focusable main landmark. The navigation wraps at narrow widths. Live and
  established learner routes keep their existing URLs and meaning.
- Live learner and administrator desktop sidebars scroll on short viewports rather
  than clipping their links and account controls.
- The administrator mobile navigation closes when switching to desktop width, so
  an open phone menu does not reappear unexpectedly when returning to phone width.
  Escape and focus restoration retain their existing behaviour.

The current browser and component tests cover link destinations/current page,
skip targets, mobile account action, menu open/Escape/focus and viewport changes.
The previous page error boundary's manual retry and return link still pass their
existing regression test. A fresh local authenticated Chromium run checks phone,
tablet and desktop layouts, keyboard activation of the skip link, no horizontal
page overflow on the sampled screens, the administrator menu and mobile sign-out.

Local verification: **206 web unit tests** in 56 files, ESLint, TypeScript and
the **204-page production build** passed. The initial sandboxed build stalled
during compilation; rerunning outside the sandbox completed. Three selected Chromium journeys passed on a freshly seeded disposable
database, including onboarding, phone sign-out and progress restoration. The
first browser attempts failed because the test assumed focus would reset to the
start after navigating to the same page. The final test checks the skip link is
the first link, focuses it and activates it with Enter; it does not prove the
initial Tab order in every browser or operating-system configuration. The admin
journey separately exercises Tab, Enter and Escape. Local test logs are under
`/private/tmp/nextscholar-p17/` and are not hosted acceptance evidence.

## Remaining human acceptance

Keyboard and responsive checks do not establish WCAG compliance, screen-reader
compatibility or the quality of every diagram and assessment flow. Conduct the
roadmap's actual-hosted acceptance, including real phone screen readers, zoom,
timed Maths/English/GAT assessments, feedback/announcements, content contrast,
diagram alt text and failure recovery. Confirm provider/hosted releases separately.
No content review, approval, migration or provider activation is included here.

**26 November follow-up:** the [complete browser regression](BROWSER_REGRESSION_2026_11_26.md)
now passes all **27 configured Chromium journeys** against the candidate containing these
navigation changes and preparation follow-ups 1–3. This supersedes the three selected
journeys as the latest local browser evidence; the historical verification above remains
unchanged. Hosted/device/screen-reader acceptance is still outstanding.

William's requested consolidated checklist for work from 28 November onward is
[here](../HUMAN_ACTION_CHECKLIST_FROM_2026_11_28.md). It distinguishes human decisions
and reviews from implementation that Codex or Claude can do in parallel.
