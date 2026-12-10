begin;

-- The landing page's waiting list. A parent's name and WhatsApp number and the child's grade; no child name.
create table waitlist_entries (
    id uuid primary key default gen_random_uuid(),
    whatsapp_e164 text check (whatsapp_e164 is null or whatsapp_e164 ~ '^\+[1-9][0-9]{7,14}$'),
    whatsapp_sha256 text not null check (whatsapp_sha256 ~ '^[0-9a-f]{64}$'),
    parent_name text check (parent_name is null or length(btrim(parent_name)) between 1 and 80),
    who text not null check (who in ('parent', 'student')),
    grade text not null check (grade in ('sd5', 'sd6', 'smp7', 'smp8', 'other')),
    wants_early boolean not null,
    lang text not null check (lang in ('en', 'id')),
    source text check (source is null or source ~ '^[a-z0-9-]{1,40}$'),
    status text not null default 'queued' check (status in ('queued', 'invited', 'withdrawn')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    -- Only a queued entry keeps contact details: invited and withdrawn entries are erased.
    check ((status = 'queued') = (whatsapp_e164 is not null and parent_name is not null))
);

create unique index waitlist_entries_one_active_number on waitlist_entries(whatsapp_sha256)
    where status <> 'withdrawn';
create index waitlist_entries_created_idx on waitlist_entries(created_at desc);

create table waitlist_consent_events (
    id bigint generated always as identity primary key,
    entry_id uuid not null references waitlist_entries(id) on delete cascade,
    action text not null check (action in ('granted', 'withdrawn')),
    notice_version text not null check (length(notice_version) between 1 and 40),
    client_consent_at timestamptz,
    server_received_at timestamptz not null default now(),
    request_id text not null check (length(request_id) between 1 and 200),
    ip_sha256 text check (ip_sha256 is null or ip_sha256 ~ '^[0-9a-f]{64}$')
);

create function waitlist_consent_events_are_final() returns trigger language plpgsql as $$
begin
    raise exception 'Waitlist consent events cannot be changed';
end;
$$;
create trigger waitlist_consent_events_final before update on waitlist_consent_events
    for each row execute function waitlist_consent_events_are_final();

alter table waitlist_entries enable row level security;
alter table waitlist_consent_events enable row level security;
revoke all on waitlist_entries, waitlist_consent_events from public, anon, authenticated;

commit;
