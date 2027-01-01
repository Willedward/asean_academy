begin;

-- "Your plan ends soon" emails to parents (28 Dec 2026). A founder sends them from Admin > Payments; nothing is
-- sent on its own, and sending is off unless ASEAN_ACADEMY_RENEWAL_EMAILS_ENABLED and ASEAN_ACADEMY_EMAIL_ENABLED
-- are both on. One row per payment and access end date, so a parent gets at most one reminder for each end date.
-- The email text and address are never stored here.
create table payment_renewal_reminders (
    id bigint generated always as identity primary key,
    payment_request_id uuid not null references payment_requests(id) on delete cascade,
    access_ends_at timestamptz not null,
    -- 'pending' is set before the send; the send records the outcome.
    status text not null check (status in ('pending', 'sent', 'failed')),
    sent_by uuid references auth.users(id) on delete set null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique (payment_request_id, access_ends_at)
);

alter table payment_renewal_reminders enable row level security;
revoke all on payment_renewal_reminders from public, anon, authenticated;

commit;
