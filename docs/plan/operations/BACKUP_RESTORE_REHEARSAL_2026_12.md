# Backup and restore rehearsal (December 2026)

For William and Alvaro. This is the short version. The detailed rules are in
[RECOVERY_ROLLBACK_2026_11_19.md](RECOVERY_ROLLBACK_2026_11_19.md) and
[API_ABUSE_RECOVERY.md](API_ABUSE_RECOVERY.md#backup-and-restore-proof).

One Supabase project, **ASEAN Academy Staging** (Pro), holds the data for both the
review site and the beta. Render runs `nextscholar-review-api` and
`nextscholar-review-web`. Every API deploy runs `bootstrap_hosted.py`, which applies
pending migrations and content.

## 1. What is backed up

- **Supabase daily backups** of the whole database (Pro plan). See them in Supabase:
  project › Database › Backups. *Check in the dashboard:* that backups are listed,
  the date of the newest one and how many days are kept. Write both down.
- **Point-in-time recovery (PITR): not enabled.** The repo never records it as on.
  It is an optional paid add-on. Without it, we can only go back to a daily backup.
- **Not in the database backup:** files in Supabase Storage, Render settings and
  secrets, Google sign-in settings, and any uploaded files such as payment screenshots.

## 2. Before the rehearsal

1. Pick a quiet time. The drill fails if anyone writes during it.
2. Check readiness (no secrets needed). Open
   `https://nextscholar-review-api.onrender.com/api/v1/ready` in a browser. You should see `"status":"ready"`,
   `schema_status: "current"` and `content_status: "current"`. Note `release.sha`.
3. Run the read-only counts check from the repo folder. Type the URL yourself when
   asked; it is not shown on screen:

   ```sh
   read -r -s -p "Database URL: " RECOVERY_DATABASE_URL; printf '\n'
   export RECOVERY_DATABASE_URL
   uv run --project services/learning_api --locked python \
     services/learning_api/scripts/recovery_status.py --database-env RECOVERY_DATABASE_URL
   unset RECOVERY_DATABASE_URL
   ```

   It only reads. It prints counts (schema versions, essay queue, XP delivery, GAT
   sessions, payments, deletions), never names or answers. Exit 0 = `observed`.
   Exit 1 = something needs attention. Exit 2 = bad setup. Save the output privately.

## 3. The rehearsal

`scripts/backup_restore_drill.py` copies the live database into a **separate, empty**
database and proves the copy is identical. It never touches the live data. It:

- refuses if source and target are the same database, or the target is not empty;
- takes a consistent read-only snapshot, runs `pg_dump`, then `pg_restore` into the target;
- compares every table's row count and checksum, plus permissions, row-level security
  and sequences.

**Easiest way: GitHub Actions.** Run the **Beta release readiness** workflow. Its
"Prove backup restoration into an empty isolated database" step copies staging into a
throwaway Postgres 16 database inside GitHub. No one types a secret.

**From the laptop** (needs `pg_dump`/`pg_restore`, already installed):

```sh
read -r -s -p "Source database URL: " SOURCE_DATABASE_URL; printf '\n'
read -r -s -p "Empty restore database URL: " RESTORE_DATABASE_URL; printf '\n'
export SOURCE_DATABASE_URL RESTORE_DATABASE_URL
uv run --project services/learning_api --locked python scripts/backup_restore_drill.py
unset SOURCE_DATABASE_URL RESTORE_DATABASE_URL
```

- `<SOURCE_DATABASE_URL>`: the Supabase **direct or session** connection string
  (not the transaction pooler).
- `<RESTORE_DATABASE_URL>`: a brand-new empty database, e.g. a local Postgres.
  Never the staging project. A fresh Supabase project is **not** empty (it has
  `auth`, `storage` and more), so the script will refuse it.

**Pass** looks like one line with `"status":"passed"`, `tables_verified`, and
`rows_verified` counts. Check that the counts look like the `recovery_status.py`
output. `"status":"blocked"` is a fail. Then delete the target and make a new one;
never rerun over it.

Limits: the drill copies all data out of Supabase, which uses bandwidth, so run it
rarely. It proves our own dump restores. It does **not** prove the Supabase daily
backup restores. *Check in the dashboard* what restoring a daily backup does
(whether it replaces the live database or makes a new project) before you need it.

Record: date, who ran it, pass or fail, time taken, newest backup time.

## 4. A real incident

Decide first: is the **app** broken, or is the **data** wrong or lost?

| Situation | Action | Who | Rough time |
| --- | --- | --- | --- |
| Bad deploy, data fine | Render › service › Events: roll back to the last good deploy (*check in the dashboard*) | William | 5–15 min |
| Tutor misbehaving | Set `ASEAN_ACADEMY_TUTOR_ENABLED=false` in Render, redeploy | William | 5–10 min |
| Data deleted or corrupted | Restore from the Supabase daily backup | William does it, Alvaro checks | 1–3 hours (estimate) |

Rollback rules: the database is not rolled back with the app. Never reverse
migrations to make old code start. If the old version does not fit the current
schema, keep fixing forward. Steps 1–8 in the runbook cover this.

Before a data restore:

1. Stop new work: pause the beta and payment approvals.
2. Write down every QRIS payment, deletion request and new sign-up since the
   newest backup. **Everything after that backup is lost** (up to about a day):
   new accounts, practice progress, essays, tutor chats, XP, payments recorded.
3. After the restore, re-apply those payments and deletion requests by hand.

Tell families (Alvaro sends it): what happened, the time window affected, whether
their child must redo any work, that payments are safe and will be re-checked, and
when the next update comes.

## 5. After a restore

1. Render › `nextscholar-review-api` › Manual deploy. The build applies pending migrations.
   Then redeploy `nextscholar-review-web`.
2. Open `/api/v1/ready`. Expect `"status":"ready"`, `release.sha` equal to the
   commit you meant to deploy, `schema_status: "current"`, `content_status: "current"`.
   An error page (503) means not ready. Stop.
3. Run `recovery_status.py` again and compare with your saved counts.
4. Spot checks with two test accounts: sign in with Google, open a lesson, answer a
   question, resume a session, check XP and a GAT test. Confirm a re-applied payment
   gives access.
5. Only then reopen the beta and send the "all clear" message.
