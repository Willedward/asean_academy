# NextScholar: plan to beta, then to production

Written 12 December 2026. This replaces the order of work in
[BETA_RELEASE_CHECKLIST_2026_12.md](operations/BETA_RELEASE_CHECKLIST_2026_12.md); use that file for extra detail on
any step.

**Who does what:** **W** = William, **A** = Alvaro, **C** = Claude (code, checks, pull requests). "C, then W" means
Claude prepares it and William approves or clicks the final button. Claude never merges, deploys, publishes or
changes hosting without William's yes.

---

## Where we are today

- **Hosting:** one Supabase project, *ASEAN Academy Staging*, now on Pro ($25/month). It holds all review approvals and
  will also hold the beta. The spare project *ASEAN Academy* sits paused in the free *NextScholar Production*
  organisation. The site runs on Render's free plan (`nextscholar-review-api` and `nextscholar-review-web`).
- **Content published so far:** 312 maths questions and 3 lessons (12 Dec). Still in draft: about 2,100 maths
  question files, 94 lesson and course files, all English (about 390 files) and all GAT (about 190 files).
- **Built and waiting to be switched on:** manual QRIS payments with screenshot and founder approval, AI essay
  feedback (OpenAI), essay worker, payment and approval emails, parent page, AI tutor (Gemini).
- **Open pull requests:** #745 (move students to a new course version, has conflicts), #738 (privacy wording draft),
  #715 (old Living Islands draft, superseded).

---

## Part 1: before beta testing

Each section is in the order it should happen. Items in the same section can be done in parallel.

### 1. Keep the site cheap and stable (this week)

- [ ] **C** Make each site update skip content that hasn't changed, so updates stop reading the whole database
  (the cause of the 22.88 GB egress this month).
- [ ] **C** Batch merges so the site updates at most a few times a day.
- [ ] **W** Check Supabase › Billing shows Pro with only *ASEAN Academy Staging*, and that daily backups are on.
- [ ] **W** Make sure *ASEAN Academy* is paused in *NextScholar Production*.
- [ ] **C, then W** Decide which Render services go paid ($7/month each) so the site never sleeps. The API should go
  paid before students arrive; the web site can stay free for now.

### 2. Finish reviewing content (biggest job, W and A)

- [ ] **W, A** Review maths in Content review; both a subject approval and an editorial approval are needed per item.
  Use the **Batch progress** filter to see which batches are partly done.
- [ ] **W, A** Review the maths lessons and the two mixed-topic islands.
- [ ] **W, A** Review English (questions, passages, lessons, forms). English is required for the beta.
- [ ] **W, A** Review GAT: at least the 5 rotating tests of 30 questions (December plan).
- [ ] **W** Each time a chunk is done: Content review › **Publish approved content** › check the total › confirm.
- [ ] **C** Each time: run the publish step on William's laptop (William pastes the database address), open the pull
  request, fix anything the checks find, merge with William's yes, confirm the site shows the new version.
- [ ] **C, then W** Switch GAT on once its tests are published.

### 3. Essays (in parallel with review)

- [ ] **W, A** Mark the 16 sample essays on the Essay marking page.
- [ ] **W** Create an OpenAI API key and add it to Render (Claude gives the exact setting names). Ask OpenAI for zero
  data retention.
- [ ] **C** Run the model test (cheap, mid and top model) against your marks; recommend the cheapest that passes.
- [ ] **W, A** Judge the model outputs on the Feedback judging page.
- [ ] **C, then W** Switch essay feedback and the essay worker on.

### 4. Payments and emails

- [ ] **W** Get the QRIS code (personal or business account) and send Claude the image.
- [ ] **C** Put the QRIS image and prices on the `/pay` page; set the plans (monthly, until next test).
- [ ] **W** Set up the Gmail app password and Render email settings (Parts A and B, paused earlier).
- [ ] **C** Send a test payment through end to end: pay page → screenshot → Admin › Payments → approve → invitation
  email arrives.
- [ ] **W** Add the `REVIEW_DATABASE_URL` GitHub secret so old payment screenshots are purged automatically.
- [ ] **W, A** Set up the WhatsApp Business app (free) with short reply templates. Claude can draft them.

### 5. Legal and privacy

- [ ] **W, A** Read the privacy notice and parent agreement (English and Bahasa Indonesia). Claude fills in the
  NextScholar name and the 90-day deletion rule.
- [ ] **W** Have an Indonesian privacy lawyer look at both, if budget allows (min age 12, parent agreement for under 18).
- [ ] **C, then W** Merge #738 once the wording is final; publish the notice on the sign-in page and in Settings.
- [ ] **W** Confirm the AI tutor stays on for the beta under the Google agreement (decided 9 Dec) and note it in the
  notice.

### 6. Web address and sign-in

- [ ] **W** Buy the address (for example `app.nextscholar.id`) and point it at the Render web service.
- [ ] **C, then W** Add the address to Supabase Auth and the Google sign-in settings.
- [ ] **W** Set up UptimeRobot (free) for the site and the API, with alerts to the NextScholar Gmail.

### 7. Clean the site

- [ ] **W** Revoke unused test invitations and delete test student accounts. Keep staff accounts.
- [ ] **W** Check Users & roles: only William and Alvaro are staff.
- [ ] **C** Confirm no test data or switched-on test features remain (league stays off until January).

### 8. Rehearse as students

- [ ] **W, A** Each make a fresh student account from a real invitation, once on a phone and once on a laptop.
- [ ] **W, A** Walk the whole journey: payment → invitation → sign in → starting check → map → lesson → practice with
  a hint and a wrong answer → GAT test → essay → parent page.
- [ ] **C** Fix what you find; repeat until one full run is clean.
- [ ] **W** Restore the latest Supabase backup into a spare database once (Claude writes the steps), to prove backups
  work.
- [ ] **W** Delete the rehearsal accounts.

### 9. Start the beta

- [ ] **W, A** Send each parent the notice and agreement; keep their reply.
- [ ] Invite in waves: 1–2 friendly families, then 5–10, then the rest.
- [ ] **A** Watch the NextScholar Gmail, WhatsApp, Reports and Payments daily.
- [ ] Before each update during the beta: backup → update → quick student check.

**Beta is ready when:** sections 1–8 are ticked, at least the maths and English needed for the first weeks are
published, and one full rehearsal ran clean.

---

## Part 2: from beta to full production

Assumes the beta ran at least 14 meaningful days with no serious problems.

### A. Learn from the beta

- [ ] **W, A** Collect feedback from families and students; list what to fix before charging more people.
- [ ] **C** Fix the top problems; check costs per family (Supabase, Render, Gemini, OpenAI).
- [ ] **W, A** Decide final prices and whether to keep manual QRIS or move to a payment gateway.

### B. Company and money

- [ ] **W, A** Register an Indonesian PT when paying families justify it; a Singapore company later if needed.
- [ ] **W** Open a business bank account and a business QRIS, or sign up with a gateway (Xendit, Midtrans) once the PT
  exists.
- [ ] **C** If a gateway is chosen, connect it so payments approve themselves; keep manual approval as a fallback.
- [ ] **W** Update the legal name on the notice, agreement and receipts.

### C. Separate production from testing

- [ ] **C, then W** Decide whether to split: keep the current project as production (it already has all approvals)
  and make a new one for testing, or the other way round. Claude writes the steps for moving approvals if needed.
- [ ] **W** Move both Render services to paid plans; add a staging copy that updates from `main`.
- [ ] **C** Move the working branch to `main` and set the site to deploy from `main` only after checks pass.
- [ ] **C** Turn on branch protection for `main` so nothing reaches families without passing checks.

### D. Safety and reliability

- [ ] **C** Load test with the expected number of students; fix slow pages.
- [ ] **C** Check error monitoring and alerts reach William and Alvaro.
- [ ] **W** Repeat the backup restore drill every month.
- [ ] **C** Confirm automatic deletion of students who left (90 days) works.
- [ ] **W** Have the lawyer re-read the notice for paying customers and the parent page.

### E. AI providers

- [ ] **W** Move the AI tutor to a provider allowed for under-18s (OpenAI planned) or confirm the Google agreement
  covers paying families.
- [ ] **C** Switch the tutor provider; re-run the tutor test questions.
- [ ] **C** Re-run the essay model test with more marked essays (up to 39).

### F. Content for the full year

- [ ] **W, A** Finish reviewing all remaining maths, English and GAT; reach the 500-question GAT bank.
- [ ] **C** Add the multi-part maths share (25–30%) and longer English passages, as planned.
- [ ] **W, A** Plan the reviewer workload for new content each month.

### G. Launch to everyone

- [ ] **C** Connect Alvaro's landing page once it's pushed to GitHub.
- [ ] **C, then W** Switch on the league (January plan).
- [ ] **W, A** Announce; open sign-ups or invitations in waves; watch costs and support daily for the first two weeks.
