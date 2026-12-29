begin;

-- An optional parent email on the public payment form. When it is given and email is switched on
-- (ASEAN_ACADEMY_EMAIL_ENABLED), the parent gets a short email after an approval or rejection.
-- The status of the latest email is kept for the admin; the email text is never stored.
alter table payment_requests
    add column parent_email text check (
        parent_email is null
        or (length(parent_email) between 3 and 320 and parent_email ~ '^[^@[:space:]]+@[^@[:space:]]+$')
    ),
    -- 'pending' is set in the decision's transaction; the send after commit records the outcome.
    add column email_status text check (email_status in ('pending', 'sent', 'failed')),
    add column email_kind text check (email_kind in ('approved', 'rejected')),
    add column email_updated_at timestamptz,
    add constraint payment_requests_email_status_complete check (
        (email_status is null) = (email_kind is null) and (email_status is null) = (email_updated_at is null)
    );

commit;
