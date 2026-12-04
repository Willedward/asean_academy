begin;

-- Optional, server-only GAT foundation. No published content or learner grants.
create table gat_question_versions (
    id uuid primary key default gen_random_uuid(),
    stable_key text not null check (stable_key ~ '^gat-[a-z0-9-]+$'),
    revision integer not null check (revision > 0),
    role text not null check (role in ('practice', 'baseline', 'endline')),
    content_sha256 text not null check (content_sha256 ~ '^[0-9a-f]{64}$'),
    payload jsonb not null check (jsonb_typeof(payload) = 'object'),
    is_current boolean not null default true,
    unique(stable_key, revision)
);
create unique index gat_question_current on gat_question_versions(stable_key) where is_current;

create table gat_form_versions (
    id uuid primary key default gen_random_uuid(),
    stable_key text not null check (stable_key ~ '^gat-[a-z0-9-]+$'),
    revision integer not null check (revision > 0),
    purpose text not null check (purpose in ('practice', 'baseline', 'endline')),
    content_sha256 text not null check (content_sha256 ~ '^[0-9a-f]{64}$'),
    payload jsonb not null check (jsonb_typeof(payload) = 'object'),
    is_current boolean not null default true,
    unique(stable_key, revision)
);
create unique index gat_form_current on gat_form_versions(stable_key) where is_current;

create table gat_form_items (
    form_version_id uuid not null references gat_form_versions(id) on delete restrict,
    position smallint not null check (position > 0),
    question_version_id uuid not null references gat_question_versions(id) on delete restrict,
    primary key(form_version_id, position),
    unique(form_version_id, question_version_id)
);

create table gat_sessions (
    id uuid primary key default gen_random_uuid(),
    student_id uuid not null references auth.users(id) on delete cascade,
    form_version_id uuid not null references gat_form_versions(id) on delete restrict,
    purpose text not null check (purpose in ('practice', 'baseline', 'endline')),
    status text not null default 'in_progress' check (status in ('in_progress', 'submitted')),
    started_at timestamptz not null default clock_timestamp(),
    deadline_at timestamptz not null,
    submitted_at timestamptz,
    result jsonb,
    response_revision integer not null default 0 check (response_revision >= 0),
    check (deadline_at > started_at),
    check ((status = 'submitted' and submitted_at is not null and result is not null)
        or (status = 'in_progress' and submitted_at is null and result is null)),
    check (result is null or jsonb_typeof(result) = 'object')
);
create unique index gat_one_diagnostic_per_purpose on gat_sessions(student_id, purpose)
    where purpose in ('baseline', 'endline');
create index gat_student_sessions on gat_sessions(student_id, started_at desc);

create table gat_session_keys (
    student_id uuid not null references auth.users(id) on delete cascade,
    idempotency_key text not null check (length(idempotency_key) between 1 and 200),
    session_id uuid not null references gat_sessions(id) on delete cascade,
    primary key(student_id, idempotency_key)
);
create table gat_responses (
    session_id uuid not null references gat_sessions(id) on delete cascade,
    position smallint not null check (position > 0),
    choice_key text not null check (choice_key ~ '^[A-Z]$'),
    saved_at timestamptz not null default clock_timestamp(),
    primary key(session_id, position)
);
create table gat_save_keys (
    session_id uuid not null references gat_sessions(id) on delete cascade,
    idempotency_key text not null check (length(idempotency_key) between 1 and 200),
    request_sha256 text not null check (request_sha256 ~ '^[0-9a-f]{64}$'),
    receipt jsonb not null check (jsonb_typeof(receipt) = 'object'),
    primary key(session_id, idempotency_key)
);

create function guard_gat_content_revision() returns trigger language plpgsql as $$
begin
    if (to_jsonb(new) - 'is_current') is distinct from (to_jsonb(old) - 'is_current') then
        raise exception 'GAT content revisions are immutable; create a new revision';
    end if;
    return new;
end;
$$;
create trigger gat_question_revision_immutable before update on gat_question_versions
    for each row execute function guard_gat_content_revision();
create trigger gat_form_revision_immutable before update on gat_form_versions
    for each row execute function guard_gat_content_revision();

create function reject_gat_form_item_mutation() returns trigger language plpgsql as $$
begin
    raise exception 'GAT form mappings are immutable; create a new form revision';
end;
$$;
create trigger gat_form_items_immutable before update or delete on gat_form_items
    for each row execute function reject_gat_form_item_mutation();

create function guard_gat_completed_session() returns trigger language plpgsql as $$
begin
    if old.status = 'submitted' and new is distinct from old then
        raise exception 'Submitted GAT evidence is immutable';
    end if;
    return new;
end;
$$;
create trigger gat_completed_session_immutable before update on gat_sessions
    for each row execute function guard_gat_completed_session();

-- Payloads include protected checkers. All reads/writes go through the server;
-- no authenticated/anon table access, even to a learner's own session.
alter table gat_question_versions enable row level security;
alter table gat_form_versions enable row level security;
alter table gat_form_items enable row level security;
alter table gat_sessions enable row level security;
alter table gat_session_keys enable row level security;
alter table gat_responses enable row level security;
alter table gat_save_keys enable row level security;
revoke all on gat_question_versions, gat_form_versions, gat_form_items,
    gat_sessions, gat_session_keys, gat_responses, gat_save_keys from public, anon, authenticated;

commit;
