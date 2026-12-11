# Manual QRIS payments

How William and Alvaro take payments for the beta. There is no payment provider: parents pay a static QRIS code and
send a screenshot, and one founder checks it against the bank app. One approval is enough.

## Before the first payment

1. **Admin › Payments › Plans and settings.**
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

On `/pay` they pick a plan, scan the QRIS code, type the amount shown, then send the child's email (twice), their
name and WhatsApp number, the parent agreement and the screenshot. They get a private status link. They should save
it: it is the only way back to the payment, and only they have it.

## Approving

Open **Admin › Payments** (content and academic admins). Payments awaiting approval come first.

1. Open the screenshot. Find the same payment in the bank app by amount, payer name, time and transaction number.
   The card shows the method: **QRIS** or **Overseas transfer**. For an overseas transfer, find it in Wise or the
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
