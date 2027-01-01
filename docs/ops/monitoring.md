# Monitoring: error reports, parent-page stats and uptime checks

Written 28 Dec 2026. Covers risk audit items OPS-4 (nothing watches the site), OLD-15 and LMC-04 (no analytics or source tags), and site audit TRK-1 and TRK-2.

Everything here is **off until its env vars are set**. With no env vars the site behaves exactly as before.

## 1. Error reports (Sentry)

What it does: when a page or the API crashes, Sentry emails us the error and the stack trace.

What it never sends (children use this app):
- No request bodies, form values, cookies, headers, users, IP addresses or stack-frame variables.
- No query strings except `utm_*`. No URL fragments, so the payment status token stays private.
- No click, typing or console breadcrumbs. No session replay, no performance tracing.
- Emails, phone numbers and long tokens in error messages are masked as `[email]`, `[number]` and `[token]`.

The rules live in `apps/web/src/lib/monitoring/scrub.ts` and `services/learning_api/src/learning_api/error_reports.py`, each with tests that feed in a child's name, email, essay, answer and WhatsApp number and check none of them comes out.

In the browser, reports are sent from parent and public pages (the same list as the Umami stats) and, on the learner side, only after the learner opts in (browser key `ns-error-reports` = `on`; see `browserReportsAllowed` in `apps/web/src/lib/monitoring/sentry-options.ts`). There is no opt-in switch in Settings yet, so learner pages send nothing for now. Note: the web server falls back to `NEXT_PUBLIC_SENTRY_DSN` when `SENTRY_DSN` is not set, so setting only the browser DSN turns on server reports too.

When it is off, the browser downloads nothing extra. When it is on, the browser loads a small Sentry file (about 34 KB gzipped) after the page starts.

### Free plan budget

Sentry's free Developer plan gives about 5,000 errors a month for one user (third-party price pages, Dec 2026; check sentry.io/pricing when signing up). To stay inside it:
- Browser: 25% of errors are sent, and at most 5 per page load. Change with `NEXT_PUBLIC_SENTRY_SAMPLE_RATE` (0 to 1).
- Next.js server and API: every error is sent. Change with `SENTRY_SAMPLE_RATE`.
- Known noise (browser extensions, ResizeObserver) is ignored.
- If one bug floods the quota, Sentry stops taking new errors until the month resets. It does not charge on the free plan.

### Setup

1. Create a free Sentry account (Developer plan). Create two projects: `nextscholar-web` (platform Next.js) and `nextscholar-api` (platform FastAPI).
2. In the Sentry org settings, under Security & Privacy, turn on "Data scrubber" and "Use default scrubbers" and turn off "Store IP addresses". This is a second safety net on top of our code.
3. On Render, set these env vars, then redeploy (the `NEXT_PUBLIC_` ones are baked in at build time):

| Service | Key | Value |
|---|---|---|
| nextscholar-review-web | `NEXT_PUBLIC_SENTRY_DSN` | DSN of `nextscholar-web` |
| nextscholar-review-web | `SENTRY_DSN` | same DSN (server errors) |
| nextscholar-review-web | `NEXT_PUBLIC_SENTRY_ENVIRONMENT` | `preview` (or `production`) |
| nextscholar-review-api | `SENTRY_DSN` | DSN of `nextscholar-api` |
| nextscholar-review-api | `SENTRY_ENVIRONMENT` | optional; defaults to `ASEAN_ACADEMY_ENV` |

4. Add an alert rule in each project: "A new issue is created" sends an email to both founders.
5. Add Sentry to the privacy notice as a service that receives technical error reports (no names or answers).

Stack traces from the browser are minified for now. Uploading source maps needs a Sentry auth token in the build and can be added later.

## 2. Parent-page stats (Umami) and campaign tags

What it does: counts visits to parent and public pages, where they came from, and a few form steps. Umami uses no cookies, so no consent banner is needed for it.

Pages counted (`apps/web/src/lib/analytics/umami.ts`): `/`, `/join`, `/plans`, `/reading-at-home`, `/parent`, `/pay` and `/pay/status`. Never counted: `/home` and everything a child uses, `/login` (children sign in there too), `/onboarding`, `/admin`. Automatic tracking is off: we send each page view ourselves, so moving from a parent page into the child app counts nothing.

What a page view carries: the path, the `utm_*` campaign tags and the site the visitor came from (for example `https://l.instagram.com`). No other query string, no fragment.

Events (no names, phone numbers or emails; values are short slugs from a fixed key list):

| Event | When | Properties |
|---|---|---|
| `join_started` | first focus in the waiting-list form | lang, source |
| `join_error` | a form field is marked invalid (once per field) | lang, field (name, whatsapp, grade, consent), source |
| `join_completed` | the waiting list accepts the form | lang, status, grade, who, source |
| `payment_started` | a parent sends the payment form | plan (monthly or until_test), method, source |

`plans_viewed` from the audit's list is the `/plans` page view. The server-side steps (account created, first lesson, paid) should be counted from our own tables, not from Umami.

Campaign tags (`apps/web/src/lib/analytics/first-touch.ts`): on the first visit to a parent page, `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term` and our own `?source=` are saved in the browser's localStorage for 30 days. This is not a cookie and holds no ID. The first link wins. When the parent joins the waiting list, the tags become the existing `source` field (for example `instagram-reel01`), so no database change was needed. `?source=` on the link still wins over utm tags.

### Free plan budget

Umami Cloud's free Hobby plan: about 100,000 events a month on 1 website, 6 months of data (third-party price pages, Nov 2026; check umami.is/pricing when signing up). One parent page load sends one page view plus a few form events, capped at 10. That is roughly 25,000 to 50,000 parent page loads a month before the limit.

### Setup

1. Create a free Umami Cloud account (Hobby). Add the website with the public domain. Copy the Website ID.
2. On Render (`nextscholar-review-web`), set and redeploy:

| Key | Value |
|---|---|
| `NEXT_PUBLIC_UMAMI_WEBSITE_ID` | the Website ID |
| `NEXT_PUBLIC_UMAMI_SCRIPT_URL` | optional; defaults to `https://cloud.umami.is/script.js` |
| `NEXT_PUBLIC_UMAMI_DOMAINS` | the public domain, so test and preview copies are not counted |

3. Optional: `NEXT_PUBLIC_KEEP_CAMPAIGN_TAGS=true` keeps campaign tags for the waiting list even with Umami off.
4. Tag every link we post, for example `?utm_source=instagram&utm_medium=social&utm_campaign=reel01`, or the short form `?source=ig-bio`.
5. Name Umami in the privacy notice as a cookieless visit counter for parent pages.

## 3. Uptime checks (Uptime Kuma)

Health endpoints to watch:
- Website: `GET /healthz` (new). Answers without calling the API, Supabase or the database, and skips the sign-in proxy.
- API: `GET /api/v1/health` (no database) and `GET /api/v1/ready` (checks the database and schema; Render already uses it).

### Why the scheduled GitHub checks never ran

GitHub runs scheduled workflows only from the default branch. `main` has no `.github/workflows`, so `staging-availability` and `production-availability` have never run. An outside checker fixes this and also tells us when GitHub itself is the problem.

### Where to run Uptime Kuma

Uptime Kuma needs an always-on machine with a disk that keeps its data. Render's free plan has neither (it sleeps after 15 minutes and loses local files), and it must not run next to the site it watches.

| Option | Cost | Notes |
|---|---|---|
| **Oracle Cloud Always Free, VM.Standard.E2.1.Micro (AMD, 1 GB), Singapore region** (recommended) | $0 | Needs a card to sign up. Oracle may reclaim Always Free VMs that stay under 20% CPU and network for 7 days; upgrading the account to Pay As You Go keeps the free resources and avoids that. Set a $1 budget alert. |
| PikaPods (hosted Uptime Kuma) | about $2.50 a month | Easiest: no server to look after. |
| Fly.io | small monthly charge | No longer a clear free tier for new accounts; needs a card. |
| UptimeRobot or Better Stack free plan | $0 | Not Uptime Kuma, but needs no host. Good as a stopgap today. |

Set up on Oracle: create the VM (Ubuntu), install Docker, then
`docker run -d --restart=always -p 3001:3001 -v uptime-kuma:/app/data --name uptime-kuma louislam/uptime-kuma:2`.
Open port 3001 only to your own IP, or put it behind a Cloudflare Tunnel, create the admin account, and turn on notifications to both founders (Telegram bot or email).

### Check interval on Render's free plan (important)

Render gives one workspace 750 free instance hours a month, shared by all free services. A free service runs while it gets traffic and sleeps after 15 idle minutes. If all hours are used, Render suspends every free service until the next month.

We have two free services (web and API). A check every 14 minutes or less keeps both awake all month: about 2 x 744 = 1,488 hours, so both would be suspended around the 15th. So on the free plan:
- Check each service **every 60 minutes**, with a 120-second timeout (waking from sleep takes about a minute) and 1 retry. Offset the two by 30 minutes.
- Each check keeps a service awake about 15 minutes, so checks use about 2 x 24 x 30 x 0.25 = 360 hours a month, leaving about 390 hours for real visitors.
- The cost: an outage can go unnoticed for up to an hour, and the first check after sleep is slow. Mark slow responses as warnings, not alerts.
- Once the API and website move to a paid always-on plan (risk audit OPS-3), there is no hour budget: check every 1 to 5 minutes.

Monitors to add: website `/healthz`, API `/api/v1/ready`, and a keyword check on `/join` for "NextScholar".

## Env var summary

| Where | Key | Turns on |
|---|---|---|
| web (build) | `NEXT_PUBLIC_SENTRY_DSN` | browser error reports |
| web | `SENTRY_DSN` | Next.js server error reports |
| web (build) | `NEXT_PUBLIC_SENTRY_SAMPLE_RATE`, `NEXT_PUBLIC_SENTRY_ENVIRONMENT`, `NEXT_PUBLIC_SENTRY_RELEASE` | optional |
| api | `SENTRY_DSN` | API error reports |
| api | `SENTRY_SAMPLE_RATE`, `SENTRY_ENVIRONMENT` | optional |
| web (build) | `NEXT_PUBLIC_UMAMI_WEBSITE_ID` | parent-page stats and campaign tags |
| web (build) | `NEXT_PUBLIC_UMAMI_SCRIPT_URL`, `NEXT_PUBLIC_UMAMI_DOMAINS` | optional |
| web (build) | `NEXT_PUBLIC_KEEP_CAMPAIGN_TAGS` | campaign tags without stats |
