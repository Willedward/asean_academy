# Beta release checklist

6 December 2026. For William and Alvaro. The beta runs on the **same site as reviewing**
(`nextscholar-review-web` and `nextscholar-review-api` on Render, one Supabase database), on paid plans.
Tick each line and write the date beside it. Do the sections in order: each one needs the one before.

Who: **W** William, **A** Alvaro, **C** Claude (prepares the change; William approves anything that goes live).

## 1. Accounts and money (start now, some take days)

- [ ] **W** Upgrade both Render services to a paid instance, so the site never sleeps.
- [ ] **W** Upgrade Supabase to a paid plan and check that daily backups are on, and for how many days they are kept.
- [ ] **W** Buy the web address (for example `app.nextscholar.id`), add it to the Render web service, and point the DNS at it.
- [ ] **C, then W** Add the new address to Supabase Auth (site URL and redirect URLs) and to the Google sign-in settings.
      Test sign-in on the new address in a private window.
- [ ] **W** Set up UptimeRobot for the two addresses, with alerts to nextscholar1@gmail.com.
- [ ] **W** Send Claude the company's registered name and country (for the privacy notice and parent agreement).
- [ ] **W, A** Confirm 112 is the right emergency number to show students in Indonesia.

## 2. Wording a lawyer should read

- [ ] **C** Put the company name into the [privacy notice and parent agreement](../product/BETA_PRIVACY_AND_CONSENT_DRAFT_2026_12.md).
- [ ] **W, A** Read both in English and Bahasa Indonesia; fix anything that sounds unnatural.
- [ ] **W** An Indonesian privacy lawyer checks them, including how PP Tunas applies to an invited beta.
- [ ] **C** Publish the notice at a public link, on the sign-in page and in Settings.

## 3. Updates waiting to go live

Take a backup first (run `.local/backup-review-db.py` on the phone hotspot; wait for **BACKUP OK**).

- [ ] **W** Approve and **C** merge the parent agreement (PR #743, database change 65).
- [ ] **W** Approve and **C** merge the full-launch branch (PR #746: study plan on the account, waiting list switched off,
      parent accounts; database changes 66–68). Not needed for day one; can follow later.
- [ ] **C** After each update: the status page shows the new version, the database is current, and the student and
      staff pages open.

## 4. Content

- [ ] **W, A** Finish review using the [review split](../STEP_2_OWNER_AND_REVIEW_CAPACITY_ROSTER_2026_12.md):
      every maths, English and GAT item fully approved, and both maths courses approved.
- [ ] **W** In Content review: **Publish approved content** → check the total → confirm.
- [ ] **C** On a `release/publish-…` branch, run `publish_approved_content.py`, open the pull request (GitHub proves only
      the release status changed), and **W** approves the merge.
- [ ] **C** After it deploys: the deploy log shows the approval check passed, and the starting and final checks open
      for a test student.
- [ ] **C, then W** Switch GAT on (`ASEAN_ACADEMY_GAT_ENABLED=true` on the API) once its tests are published.

## 5. Settings for students

Changed in `render.yaml` by **C**, approved by **W**. Each goes live on the next deploy.

| Setting | Now | For the beta | Why |
| --- | --- | --- | --- |
| `ASEAN_ACADEMY_ALLOW_DRAFT_CONTENT` | true | **false** | Students see published content only. Reviewing drafts keeps working (tested 6 Dec) |
| `ASEAN_ACADEMY_LIVING_ISLANDS_UI` | default | default | The new design for everyone |
| `ASEAN_ACADEMY_GAT_ENABLED` | off | **true**, after section 4 | GAT is in the December beta |
| `ASEAN_ACADEMY_TUTOR_AUDIENCE` | staff | **staff** | Gemini's terms exclude under-18s. Stays staff until the tutor moves to an allowed provider |
| `ASEAN_ACADEMY_ENGLISH_ESSAY_FEEDBACK_ENABLED` | false | false | Essay feedback is not in the first beta |
| `ASEAN_ACADEMY_WAITLIST_ENABLED` | false | false, or true once the landing page is approved | |
| `ASEAN_ACADEMY_LEARNER_TIMEZONE` | Asia/Jakarta (default) | **W** to confirm | "Today", streaks and due days use it |
| League (engagement preview) | off | off | The league starts in January |

## 6. Clean the site

- [ ] **W** In Invitations, revoke every unused test invitation.
- [ ] **W** Delete test student accounts made while testing (Students → the account → delete). Keep staff accounts.
- [ ] **W** Check Users & roles: only William and Alvaro are staff; Alvaro is an academic administrator.
- [ ] **C** Confirm no test data remains: no synthetic GAT forms, league or payments switched on.

## 7. Rehearse with founders

- [ ] **W, A** Each make one fresh student account with a real invitation, on a phone and on a laptop.
- [ ] Walk the whole journey: sign in → starting check → map → a lesson → practice with a hint, a wrong answer and
      Show me how → Try again → a checkpoint → English lesson and checkpoint → a GAT test → Me and Plan.
- [ ] **W** Restore the latest backup into a spare database (Claude prepares the steps) to prove it works.
- [ ] **W** Note anything broken; **C** fixes it; repeat until a full run is clean.
- [ ] **W** Delete the rehearsal student accounts again.

## 8. Inviting students

- [ ] **W, A** For each student under 18: send the parent the notice and agreement, and save the parent's own reply in
      the private folder.
- [ ] **W** In Invitations: choose **A student under 18**, enter the birth month and the agreement date, and send the
      invitation link. Students must be at least 12.
- [ ] Start with 1–2 friendly students, then 3–5, then the rest (10–30 in total).
- [ ] **A** Watch nextscholar1@gmail.com and the Reports inbox daily, and Deletion requests if parent accounts are live.

## 9. During the beta

- [ ] Daily: UptimeRobot alerts, the Reports inbox, and any "could not load" reports from students.
- [ ] Before each update: a backup, then the update, then a quick check of one student journey.
- [ ] Count meaningful beta days (at least 14) before charging families.
- [ ] Ninety days after the beta ends, data of students who did not continue is deleted (being built).

## If something goes wrong

- **Site down:** check Render's dashboard and the status page `…/api/v1/ready`. Tell Claude the time and what you saw.
- **A bad update:** the database changes only move forward, so the old version cannot simply be redeployed. Claude fixes
  forward; if data is damaged, restore the backup taken before the update.
- **A wrong question:** mark it changes requested in Content review. Claude corrects it as a new revision; students
  keep their history.
