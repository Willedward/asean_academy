begin;

-- Who asked for an amount hold (25 Dec 2026 security review, M1).
--
-- Each plan has 999 amount codes, and a hold keeps one for three days. Holds are now tied to the account that asked
-- (or, for a parent who is not signed in, an HMAC of their network address), so asking again reuses the same hold
-- and one holder can keep only a few at once. Only the HMAC is stored, never an account id or an address.
alter table payment_amount_holds add column holder_sha256 text check (holder_sha256 ~ '^[0-9a-f]{64}$');
create index payment_amount_holds_holder_idx on payment_amount_holds(holder_sha256, expires_at)
    where used_at is null;

commit;
