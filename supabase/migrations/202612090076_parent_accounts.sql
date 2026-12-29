begin;

-- Parents sign in with their own account and link to a child with a one-time code the child's account shows.
alter type academy_user_role add value if not exists 'guardian';

create table guardian_link_codes (
    id uuid primary key default gen_random_uuid(),
    student_id uuid not null references auth.users(id) on delete cascade,
    code_sha256 text not null unique check (code_sha256 ~ '^[0-9a-f]{64}$'),
    expires_at timestamptz not null,
    used_at timestamptz,
    used_by uuid references auth.users(id) on delete set null,
    created_at timestamptz not null default now()
);
create index guardian_link_codes_student_idx on guardian_link_codes(student_id, created_at desc);

create table guardian_links (
    guardian_id uuid not null references auth.users(id) on delete cascade,
    student_id uuid not null references auth.users(id) on delete cascade,
    linked_at timestamptz not null default now(),
    unlinked_at timestamptz,
    primary key (guardian_id, student_id)
);
create index guardian_links_student_idx on guardian_links(student_id) where unlinked_at is null;

-- Every switch change is kept. The latest event per key is the current choice.
create table guardian_consent_events (
    id bigint generated always as identity primary key,
    student_id uuid not null references auth.users(id) on delete cascade,
    guardian_id uuid references auth.users(id) on delete set null,
    consent_key text not null check (consent_key in ('learning', 'aiTutor', 'recordings', 'monthlyReport', 'marketing')),
    granted boolean not null,
    notice_version text not null check (length(notice_version) between 1 and 40),
    request_id text not null check (length(request_id) between 1 and 200),
    created_at timestamptz not null default clock_timestamp()
);
create index guardian_consent_events_student_idx on guardian_consent_events(student_id, consent_key, id desc);

create table guardian_deletion_requests (
    id uuid primary key default gen_random_uuid(),
    student_id uuid not null references auth.users(id) on delete cascade,
    guardian_id uuid references auth.users(id) on delete set null,
    note text check (note is null or length(note) <= 500),
    status text not null default 'open' check (status in ('open', 'done', 'declined')),
    created_at timestamptz not null default now(),
    closed_at timestamptz,
    check ((status = 'open') = (closed_at is null))
);
create unique index guardian_deletion_requests_one_open on guardian_deletion_requests(student_id) where status = 'open';

create function guardian_consent_events_are_final() returns trigger language plpgsql as $$
begin
    raise exception 'Consent events cannot be changed';
end;
$$;
create trigger guardian_consent_events_final before update on guardian_consent_events
    for each row execute function guardian_consent_events_are_final();

alter table guardian_link_codes enable row level security;
alter table guardian_links enable row level security;
alter table guardian_consent_events enable row level security;
alter table guardian_deletion_requests enable row level security;
revoke all on guardian_link_codes, guardian_links, guardian_consent_events, guardian_deletion_requests
    from public, anon, authenticated;

commit;
