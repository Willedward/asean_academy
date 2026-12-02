# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Parents in Indonesia** (Surabaya, Jakarta and other cities) are the buyers and decide. They mostly use budget Android phones and prefer WhatsApp over email. Confirmed 8 Nov 2026.
- **Their children, aged 11 to 14** (SD kelas 5 to SMP kelas 8), preparing for Singapore's ASEAN Scholarship selection test (Sec 1 or Sec 3 entry), are the daily users.
- **Former ASEAN scholars (alumni)** mark essays, run tutoring sessions and mock interviews.

## Product Purpose

NextScholar helps Indonesian families prepare for the ASEAN Scholarship: maths, English, the General Ability Test (GAT) and the interview, with a readiness report for parents. Success means children practise regularly with material that matches the real test, and parents always know where their child stands.

During the private beta, success for the public site is parents joining the beta list (WhatsApp number, child's grade, consent), with the free 15-minute maths check as the second action.

## Positioning

Built and run by Indonesian former ASEAN scholars who sat the same test, with practice that looks like the real papers and a game children want to open. Confirmed 8 Nov 2026.

## Operating Context

- Families discover NextScholar through Instagram, WhatsApp shares and word of mouth. Every post points to one interest link (`/register`).
- The student app is a game, "Living Islands": an island map, a hornbill companion that grows, practice papers, Review (spaced repetition on a 1, 3, 7, 16, 35 day ladder; called "Try again" before 2 Dec 2026), checkpoints, mocks.
- Parents create the account first, then add the child. Parents get a monthly report.
- Short sessions on phones or laptops.

## Capabilities and Constraints

- Stack: Next.js 16, React 19, TypeScript strict, Tailwind 4 (William's repo). Prototype code lives in `apps/web/src/living-islands/`.
- Bilingual pages for parents and public pages (English and Bahasa Indonesia). Lessons are in English, like the test.
- Parent-first accounts and consent (Indonesian child data rules); no stranger contact for children (preset cheers only).
- NextScholar is not part of, or endorsed by, Singapore's MOE or the ASEAN Scholarship.
- Undecided: beta month (A73), pricing after the beta (A110), alumni names and photos (A108); other interest page placeholders A109, A111, A112.

## Brand Commitments

- Name: NextScholar. Mark: two diagonal strokes, ink and gold.
- Three layers: brand (parents and public pages, Figtree), study (all non-map student screens, Figtree, plain), world (maps, calmer game style). Decided 1 Dec 2026 (A113).
- Display font: Fraunces for headlines on the public pages and the study page titles, Figtree for everything else ("Calm islands", phase 36, 2 Dec 2026). The map's world look keeps its game fonts.
- Calm islands look (2 Dec 2026): cream pages, white cards with a hairline, pill buttons, gold only for the one main button, teal for the second, mint for progress and done.
- Voice: plain, warm, honest. No em dashes, no emoji. No pressure or guilt wording for children.

## Evidence on Hand

- Real: the app itself (screens can be shown), the founders' own scholarship background.
- Not yet available, and must not be invented: alumni photos and names beyond the founders, testimonials, user numbers, results, ratings, prices after the beta, the beta month.

## Product Principles

1. Honest over impressive: never show numbers, quotes or claims we cannot back up.
2. Parents decide, children use: speak to parents in words, show children's fun in pictures.
3. Real test shape: practice, marking and mocks mirror the actual papers.
4. Calm, not pushy: no countdowns, fake scarcity or guilt.
5. Phone first: works well on a budget Android phone with a slow connection.

## Accessibility & Inclusion

- WCAG AA contrast, 44px tap targets, text at least 13px on phone, keyboard and screen-reader support, reduced motion and a Lite mode for slow phones.
