# Manual QRIS payments

How William and Alvaro take payments for the beta. There is no payment provider: parents pay a static QRIS code or
transfer to a bank account (staff choose which), and send a screenshot, and one founder checks it against the bank app. One approval is enough.

## Before the first payment

1. **Admin › Payments › Plans and settings.**
   - **How parents pay:** choose **QRIS image** or **Bank transfer**. For bank transfer, fill in the bank name, the
     account number (digits only; spaces and dashes are removed), the account holder name and, optionally, a short
     note such as "Account in the name of …, NextScholar co-founder". The details live in the database, never in
     code. Admin refuses bank transfer until all three are filled in, and refuses to empty one while it is on. Every
     change is kept in the payment audit trail (who, when, old and new value); account numbers there and in the logs
     show only their last four digits. Payments are open only when the chosen way to pay is set up (the QRIS image,
     or all three bank details) and at least one plan is on sale; the panel says which.
   - Upload the QRIS image (JPEG, PNG or WebP, up to 2 MB). Until it is set, the payment page says payments aren't
     open yet.
   - Add the plans, in rupiah:
     - **Monthly:** one month of access from approval. A second monthly payment starts when the current one ends.
     - **Until the test:** access through the whole test date (Jakarta time). Add one plan per test date.
   - Set **Free beta ends**: invited beta testers keep free access through this date. Empty means no end yet.
   - Optional: **Overseas payment details**, for example Wise or bank transfer details with the account name and
     number, and tick **Show on the payment page**. Parents then see a "Paying from outside Indonesia?" section under
     the QRIS code. It says many Thai and other bank apps can scan QRIS, shows your text as plain text, and says
     prices are in rupiah and their app or Wise converts them. There are no live exchange rates.
2. Send parents the payment page: `<web address>/pay`. It needs no account.

## What the parent does

On `/pay` (English, or Bahasa Indonesia with the ID switch or `/pay?lang=id`) they pick a plan and see the exact
amount to pay. With QRIS they scan the code and type that amount; with bank transfer they see the bank, the account
number and the amount, each with a Copy button, and "Please transfer this exact amount, including the last 3 digits,
so we can match your payment". Then they send the child's email (twice), their
name and WhatsApp number, optionally their own email, the parent agreement and the screenshot. They get a private status link. They should save
it: it is the only way back to the payment, and only they have it.

### The unique amount

Every amount the page shows carries a unique 3-digit code from 001 to 999: Rp 299.000 becomes, say, Rp 299.047. The
code is held for that parent for three days from when the page shows it (a reload keeps the same amount), and is
never given to another payment of that plan that is waiting for approval or was rejected and can still be re-sent,
nor to any amount another waiting payment asks for. Upgrades get a code on top of the difference. The code is only
for matching: it is not counted as money paid towards the plan when working out an upgrade. Payments sent from a page
opened before codes existed have no code and the plain price. If a parent submits after their three days ran out and
the code went to someone else, Admin flags **Same amount as another pending payment**.

### Optional: the amount inside the QRIS code (off by default)

With this on, `/pay` and the upgrade page draw the QRIS code with the parent's exact amount (unique code included)
already filled in, so most apps show the amount and the parent only checks it and pays. The amount comes from the
server's amount hold, never from what the parent types. Matching stays manual and nothing else changes. The merchant
fields in the code (the merchant account, NMID and name) are copied as they are, so the money goes to the same account.

How it works: the page takes the static QRIS text, checks its checksum, changes tag 01 from 11 (static) to 12
(dynamic), removes any amount, tip or fee tags (54 to 57), adds tag 54 with the amount and writes a new checksum
(`apps/web/src/lib/qris-amount.ts`). If anything looks wrong (bad checksum, already dynamic, not rupiah, amount over
Rp 10.000.000) it shows the uploaded QRIS image instead, exactly as before.

To switch it on, set these on the Render **web** service and redeploy (they are build-time values):

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_QRIS_AMOUNT_IN_CODE` | `true` (anything else, or unset, means off) |
| `NEXT_PUBLIC_QRIS_STATIC_PAYLOAD` | the text inside the uploaded QRIS image, starting `000201010211` and ending with tag 63 (`6304` plus 4 characters). Read it with a QR reader that shows the raw text, for example `zbarimg --raw qris.png` on a computer. It is not a secret: anyone who scans the printed code can read it |
| `NEXT_PUBLIC_QRIS_PAYLOAD_VERSION` | the `qris_version` shown by `GET /api/v1/payments/options` (the first 12 characters of the image's SHA-256, `shasum -a 256 qris.png \| cut -c1-12`) |

The version ties the text to the uploaded image. If someone uploads a new QRIS image, the versions stop matching and
the page goes back to the static image until both values are updated. To switch off, set
`NEXT_PUBLIC_QRIS_AMOUNT_IN_CODE` to `false` and redeploy.

Before switching it on for parents, test with real money on a preview deploy: scan the code with at least four apps
(for example GoPay, DANA, OVO or ShopeePay, and one bank app such as BCA mobile), pay a small plan, and check that
each app shows the right amount and merchant name and that the money lands in the merchant account. Some apps may let
the parent change the amount or refuse the code; the page still shows the amount to pay, so the manual check catches it.

## Approving

Open **Admin › Payments** (content and academic admins). Payments awaiting approval come first.

1. Open the screenshot. Find the same payment in the bank app by amount, payer name, time and transaction number.
   The card shows the exact amount and its **unique code** (the last three digits): one bank statement line of exactly
   that amount is this family's. The card shows the method: **QRIS**, **Bank transfer** or **Overseas transfer**. For an overseas transfer, find it in Wise or the
   bank account you named instead; the receipt is checked the same way.
2. Watch the flags:
   - **Same screenshot as another payment:** someone reused a screenshot. Check both.
   - **Another pending payment for this child:** the parent may have paid twice, or sent the form twice.
3. **Approve.**
   - If the child already has an account, access starts at once.
   - If not, the app makes the usual student invitation for the child's email, with the parent agreement from the
     form. The parent sees the sign-up link on their status page. You can also copy it from the card and send it on
     WhatsApp. The child opens it and signs in with Google using that email; onboarding is unchanged.
4. **Reject** with a reason the parent will see, such as "The amount is wrong" or "We can't read the screenshot".
   The parent can send a new screenshot from their status link. A rejection with no reply closes after 30 days.

Other actions:

- **Mark as paid manually:** approve without a usable screenshot, for example after checking the bank app. Write how
  you confirmed it.
- **Record a payment without a screenshot** (bottom of the page): for money that came another way. It is approved
  straight away, and you get the parent's status link to send them.
- **Correct child email:** for a typo, before or after approval. Access moves to the corrected email. An unused
  invitation for the old email is revoked, and a new one is made if the new email has no account.

## Telling the parent

- **Message on WhatsApp** (on every payment card) opens a WhatsApp chat with the parent's number and a short message
  already typed in: received (awaiting approval), approved (plan, last day of access and the child's sign-in steps,
  with the sign-up link when there is one) or not approved (the reason, and a reminder to use their saved status
  link). Read it, change it if needed, and press send. Nothing is sent by the app; it is only a link.
- **Email:** the form has an optional parent email. When email is switched on (below) and the parent gave one, the app
  emails them after **Approve**, **Mark as paid manually**, **Record a payment without a screenshot** and **Reject**.
  The approval email gives the plan, the last day of access and the sign-in steps with the sign-up link; the
  rejection email gives the reason and the parent's private status link. The card shows the email's state:
  sending, sent or failed to send. A failed email never undoes the decision: send the WhatsApp message instead.

### One-time setup: parent emails (off by default)

Set these on the Render API service, then redeploy. Any SMTP service works; Gmail is the simplest start.

| Variable | Gmail value |
| --- | --- |
| `ASEAN_ACADEMY_EMAIL_ENABLED` | `true` |
| `SMTP_HOST` | `smtp.gmail.com` |
| `SMTP_PORT` | `587` |
| `SMTP_USERNAME` | the full Gmail address, for example `nextscholar.id@gmail.com` |
| `SMTP_PASSWORD` | a 16-character **app password** for that account (spaces are ignored) |
| `ASEAN_ACADEMY_EMAIL_FROM` | `NextScholar <nextscholar.id@gmail.com>` (must be the same Gmail address) |
| `ASEAN_ACADEMY_EMAIL_REPLY_TO` | optional, for example `nextscholar1@gmail.com` |
| `ASEAN_ACADEMY_PUBLIC_WEB_URL` | the web app's address, for example `https://nextscholar-review-web.onrender.com` (defaults to the first CORS origin) |

To make the Gmail app password: sign in to that Google account, turn on **2-Step Verification**
(myaccount.google.com › Security), then open myaccount.google.com/apppasswords, create one named "NextScholar" and copy
the 16 characters. Gmail allows about 500 emails a day, which is plenty for the beta.

Other providers use the same variables: Google Workspace (`smtp.gmail.com`, a Workspace app password), Resend
(`smtp.resend.com`, username `resend`, password an API key, sender on a verified domain) or Brevo
(`smtp-relay.brevo.com`, the SMTP login and key from the Brevo dashboard). Port 465 (implicit TLS) also works.
If email is switched on without `SMTP_HOST` and `ASEAN_ACADEMY_EMAIL_FROM`, the API refuses to start, so set them
together.

Status links in rejection emails work for payments sent after this change (it derives the link from
`ASEAN_ACADEMY_ABUSE_HASH_SECRET`; changing that secret breaks links in emails already sent, not the parents' saved
links). For older payments the email asks the parent to use the link they saved.

## Refunds

Send the money back from the bank app first. Then press **Refund** on the payment and add a note. The access from
that payment ends at once, and an unused invitation from it is revoked. Other payments for the same child are not
affected.

## Turning the paywall on

The paywall is off by default (`ASEAN_ACADEMY_PAID_ACCESS_ENABLED=false`). While it is off, nothing about learner
access changes, even for approved payments.

When it is on, a student needs one of these to open the course:

- an active paid access period, or
- free beta access: their enrolment came from an invitation with **Free beta tester** ticked (every invitation made
  before payments was), and the free beta end date has not passed.

Students without either see "Ask your parent to subscribe" instead of the course. Staff are never blocked.

To switch it on:

1. Make sure the QRIS image, plans and free beta end date are set, and every paying child is approved.
2. In Render, set `ASEAN_ACADEMY_PAID_ACCESS_ENABLED=true` on the API service and redeploy.
3. Sign in as a test student without access and check the "Ask your parent to subscribe" page. Then check a free
   beta tester still gets in.

To switch it off, set it back to `false` and redeploy.

New invitations: untick **Free beta tester** in Admin › Invitations for a paying family. Invitations made by an
approved payment are never free beta.

## Reminders and records

- Parents (on their status page) and learners (on the map) see a renewal reminder in the last 7 days of access.
- A parent with a parent account (`/parent`) sees, for each linked child, the active plan, the last day of access, the
  same renewal reminder, the latest payment and its status, and a **Subscribe or renew** link to `/pay`.
- Screenshots are deleted 90 days after a decision. The API does this whenever Payments is opened or a parent sends
  or checks a payment. `uv run python scripts/purge_payment_screenshots.py` in `services/learning_api` runs it by hand.
  The GitHub workflow **Purge payment screenshots** also runs it every day (02:17 Jakarta time) and can be started
  from the Actions tab. It skips with a notice until the secret below is added.

### One-time setup: daily screenshot purge

1. In GitHub, open the repository's **Settings › Secrets and variables › Actions › New repository secret**.
2. Name: `REVIEW_DATABASE_URL`. Value: the same PostgreSQL connection string the review API uses
   (`ASEAN_ACADEMY_DATABASE_URL` on Render; use the Supabase **session pooler** string, which works from GitHub).
3. Open **Actions › Purge payment screenshots › Run workflow** once. The log shows only counts, for example
   `{"expired_requests": 0, "deleted_screenshots": 0}`, never the address.
- **Download all as CSV** exports every payment for your records. The payment page shows a payment confirmation,
  not a tax invoice; there is no registered company yet.
- Every approval, rejection, refund, correction and settings change is kept in an audit table.
- Erasing a child's account removes their access grants and screenshots, and replaces the child's email and birth
  month on the payment with a placeholder. The parent's payment record stays.

## What a paying family gets

Paid access covers all three subjects: maths, English and GAT. On approval, the child is enrolled in the `sec3-entry` track (Secondary 1 and 2 maths). English needs no separate enrolment; it is open to any signed-in learner. GAT needs an active enrolment, which the maths track provides. When the paywall is on, the web app sends any learner without active access to "Ask your parent to subscribe", whatever the subject.
