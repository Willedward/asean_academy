begin;

-- Manual QRIS payments: a parent pays a static QRIS code, uploads a screenshot on a public page, and a founder
-- approves it. Approval creates the usual student invitation for the child's email, or adds access to their account.
-- The test-only payment_test_* tables stay as they are.

-- Invited beta testers keep free access until the admin-set beta end date. Every invitation so far is a
-- free beta invitation; staff untick it for paying families.
alter table beta_invitations add column if not exists free_beta boolean not null default true;

create table payment_plans (
    id uuid primary key default gen_random_uuid(),
    kind text not null check (kind in ('monthly', 'until_test')),
    label text not null check (length(btrim(label)) between 1 and 80),
    price_idr bigint not null check (price_idr between 1000 and 100000000),
    test_date date,
    active boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    check ((kind = 'until_test') = (test_date is not null))
);

-- One row only.
create table payment_settings (
    id boolean primary key default true check (id),
    qris_image bytea check (qris_image is null or octet_length(qris_image) between 1 and 2097152),
    qris_media_type text check (qris_media_type in ('image/jpeg', 'image/png', 'image/webp')),
    qris_sha256 text check (qris_sha256 ~ '^[0-9a-f]{64}$'),
    qris_updated_at timestamptz,
    beta_ends_on date,
    -- Optional instructions for parents paying from outside Indonesia (Wise, bank transfer). Plain text.
    overseas_enabled boolean not null default false,
    overseas_details text check (overseas_details is null or length(overseas_details) between 1 and 2000),
    updated_by uuid references auth.users(id) on delete set null,
    updated_at timestamptz not null default now(),
    check ((qris_image is null) = (qris_media_type is null) and (qris_image is null) = (qris_sha256 is null))
);
insert into payment_settings (id) values (true);

-- A parent pays without an account. Everyone pays the plain plan price; founders match the screenshot
-- (payer name, time, bank transaction number) against their bank app.
create table payment_requests (
    id uuid primary key default gen_random_uuid(),
    -- The parent's private status link carries the token. Only its digest is kept.
    status_token_sha256 text not null unique check (status_token_sha256 ~ '^[0-9a-f]{64}$'),
    reference text not null unique check (reference ~ '^NSP-[A-Z0-9]{6}$'),
    -- The Google account the child signs in with. Replaced with 'deleted-<id>' when the child is erased.
    child_email text not null check (length(btrim(child_email)) > 3),
    parent_name text not null check (length(btrim(parent_name)) between 1 and 80),
    parent_whatsapp text not null check (parent_whatsapp ~ '^\+[1-9][0-9]{7,14}$'),
    -- The same parent agreement an admin records on a student invitation. Cleared when the child is erased.
    birth_month date,
    parent_agreed_on date not null,
    parent_notice_version text not null check (length(parent_notice_version) between 1 and 40),
    -- Filled when the child already has an account at approval, or once they sign up.
    student_id uuid references auth.users(id) on delete set null,
    invitation_id uuid references beta_invitations(id) on delete set null,
    -- Counts invitations made for this payment, so a corrected email gets a new code.
    invitation_generation smallint not null default 0 check (invitation_generation between 0 and 100),
    plan_id uuid not null references payment_plans(id) on delete restrict,
    -- What the parent agreed to, kept even if the plan is edited later.
    plan_kind text not null check (plan_kind in ('monthly', 'until_test')),
    plan_label text not null,
    test_date date,
    amount_idr bigint not null check (amount_idr between 1000 and 100000000),
    payment_method text not null default 'qris' check (payment_method in ('qris', 'overseas_transfer')),
    status text not null default 'awaiting_approval' check (
        status in ('awaiting_approval', 'approved', 'rejected', 'refunded', 'expired')
    ),
    rejection_reason text check (rejection_reason is null or length(rejection_reason) between 1 and 500),
    admin_note text check (admin_note is null or length(admin_note) between 1 and 500),
    decided_by uuid references auth.users(id) on delete set null,
    decided_at timestamptz,
    submitted_at timestamptz,
    created_by uuid references auth.users(id) on delete set null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    check ((plan_kind = 'until_test') = (test_date is not null)),
    check (status <> 'rejected' or rejection_reason is not null),
    check ((status = 'awaiting_approval') = (decided_at is null))
);
create index payment_requests_email_idx on payment_requests(child_email);
create index payment_requests_student_idx on payment_requests(student_id) where student_id is not null;
create index payment_requests_status_idx on payment_requests(status, created_at);

-- Screenshots are deleted 90 days after a decision.
create table payment_screenshots (
    id uuid primary key default gen_random_uuid(),
    payment_request_id uuid not null references payment_requests(id) on delete cascade,
    media_type text not null check (media_type in ('image/jpeg', 'image/png', 'image/webp')),
    content bytea not null check (octet_length(content) between 1 and 2097152),
    sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
    uploaded_at timestamptz not null default clock_timestamp()
);
create index payment_screenshots_request_idx on payment_screenshots(payment_request_id, uploaded_at desc);
create index payment_screenshots_sha_idx on payment_screenshots(sha256);

-- Keyed to the child's account, or to the child's email until they sign up.
create table payment_access_grants (
    id uuid primary key default gen_random_uuid(),
    student_id uuid references auth.users(id) on delete cascade,
    child_email text not null check (length(btrim(child_email)) > 3),
    payment_request_id uuid not null unique references payment_requests(id) on delete cascade,
    starts_at timestamptz not null,
    ends_at timestamptz not null,
    revoked_at timestamptz,
    created_at timestamptz not null default now(),
    check (ends_at > starts_at)
);
create index payment_access_grants_student_idx on payment_access_grants(student_id, ends_at desc);
create index payment_access_grants_email_idx on payment_access_grants(child_email, ends_at desc);

-- Append-only record of every admin action on payments, plans and settings.
create table payment_admin_events (
    id bigint generated always as identity primary key,
    actor_id uuid references auth.users(id) on delete set null,
    action text not null check (action in (
        'approve', 'reject', 'mark_paid', 'manual_payment', 'refund', 'email_correct', 'plan_create', 'plan_update',
        'settings_update', 'qris_upload'
    )),
    payment_request_id uuid references payment_requests(id) on delete set null,
    plan_id uuid references payment_plans(id) on delete set null,
    details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object'),
    request_id text check (request_id is null or length(request_id) between 1 and 200),
    created_at timestamptz not null default clock_timestamp()
);
create index payment_admin_events_request_idx on payment_admin_events(payment_request_id, id);

create function payment_admin_events_are_final() returns trigger language plpgsql as $$
begin
    -- References may be cleared when a parent's or child's account is erased; nothing else changes.
    if tg_op = 'UPDATE' and new.id = old.id and new.action = old.action and new.details = old.details
       and new.created_at = old.created_at and new.request_id is not distinct from old.request_id then
        return new;
    end if;
    raise exception 'Payment admin events cannot be changed';
end;
$$;
create trigger payment_admin_events_final before update or delete on payment_admin_events
    for each row execute function payment_admin_events_are_final();

alter table payment_plans enable row level security;
alter table payment_settings enable row level security;
alter table payment_requests enable row level security;
alter table payment_screenshots enable row level security;
alter table payment_access_grants enable row level security;
alter table payment_admin_events enable row level security;
revoke all on payment_plans, payment_settings, payment_requests, payment_screenshots, payment_access_grants,
    payment_admin_events from public, anon, authenticated;

commit;
