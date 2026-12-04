begin;

-- GAT content contract v2 and the real learner records. The v1 tables keep serving the
-- synthetic test preview only. Everything here is server-only; payloads hold the answers.

-- Review kinds and the GAT academic decision. No human decision is recorded here.
alter table content_review_records drop constraint content_review_records_item_kind_check;
alter table content_review_records add constraint content_review_records_item_kind_check
    check (item_kind in ('course','lesson','question','tutor_grounding',
        'english_lesson','english_checkpoint_form','english_assessment_form',
        'english_passage','english_question','english_essay_prompt','english_essay_rubric',
        'gat_question','gat_set'));
alter table content_review_records drop constraint content_review_records_dimension_check;
alter table content_review_records add constraint content_review_records_dimension_check
    check (dimension in ('mathematics', 'english', 'gat', 'editorial'));
alter table content_lifecycle_requests drop constraint content_lifecycle_requests_item_kind_check;
alter table content_lifecycle_requests add constraint content_lifecycle_requests_item_kind_check
    check (item_kind in ('course','lesson','question','tutor_grounding',
        'english_lesson','english_checkpoint_form','english_assessment_form',
        'english_passage','english_question','english_essay_prompt','english_essay_rubric',
        'gat_question','gat_set'));

create table gat_bank_question_versions (
    id uuid primary key default gen_random_uuid(),
    stable_key text not null check (stable_key ~ '^gat-[a-z0-9-]+$'),
    revision integer not null check (revision > 0),
    pool text not null check (pool in ('practice', 'test')),
    type_key text not null check (type_key ~ '^gat-[a-z0-9-]+$'),
    type_name text not null check (length(btrim(type_name)) > 0),
    status text not null check (status in ('draft', 'published', 'retired')),
    content_sha256 text not null check (content_sha256 ~ '^[0-9a-f]{64}$'),
    review_fingerprint text not null check (review_fingerprint ~ '^[0-9a-f]{64}$'),
    identity_sha256 text not null check (identity_sha256 ~ '^[0-9a-f]{64}$'),
    payload jsonb not null check (jsonb_typeof(payload) = 'object'),
    is_current boolean not null default true,
    unique(stable_key, revision)
);
create unique index gat_bank_question_current on gat_bank_question_versions(stable_key)
    where is_current;
create index gat_bank_question_practice on gat_bank_question_versions(type_key)
    where is_current and pool = 'practice' and status = 'published';

create table gat_bank_assets (
    question_version_id uuid not null references gat_bank_question_versions(id) on delete restrict,
    asset_key text not null check (asset_key ~ '^[a-z0-9-]+$'),
    content_sha256 text not null check (content_sha256 ~ '^[0-9a-f]{64}$'),
    svg text not null check (length(svg) between 1 and 120000),
    primary key(question_version_id, asset_key)
);

create table gat_bank_set_versions (
    id uuid primary key default gen_random_uuid(),
    stable_key text not null check (stable_key ~ '^gat-[a-z0-9-]+$'),
    revision integer not null check (revision > 0),
    pool text not null check (pool in ('practice', 'test')),
    rotation integer check (rotation > 0),
    duration_seconds integer check (duration_seconds between 60 and 28800),
    status text not null check (status in ('draft', 'published', 'retired')),
    content_sha256 text not null check (content_sha256 ~ '^[0-9a-f]{64}$'),
    review_fingerprint text not null check (review_fingerprint ~ '^[0-9a-f]{64}$'),
    payload jsonb not null check (jsonb_typeof(payload) = 'object'),
    is_current boolean not null default true,
    unique(stable_key, revision),
    check ((pool = 'test') = (rotation is not null and duration_seconds is not null)),
    check (pool = 'test' or (rotation is null and duration_seconds is null))
);
create unique index gat_bank_set_current on gat_bank_set_versions(stable_key) where is_current;

create table gat_bank_set_items (
    set_version_id uuid not null references gat_bank_set_versions(id) on delete restrict,
    position smallint not null check (position > 0),
    question_version_id uuid not null references gat_bank_question_versions(id) on delete restrict,
    primary key(set_version_id, position),
    unique(set_version_id, question_version_id)
);

-- Timed tests -------------------------------------------------------------------------------

create table gat_test_sessions (
    id uuid primary key default gen_random_uuid(),
    student_id uuid not null references auth.users(id) on delete cascade,
    set_version_id uuid not null references gat_bank_set_versions(id) on delete restrict,
    set_key text not null,
    attempt_number integer not null check (attempt_number > 0),
    status text not null default 'in_progress' check (status in ('in_progress', 'submitted')),
    started_at timestamptz not null default clock_timestamp(),
    deadline_at timestamptz not null,
    submitted_at timestamptz,
    result jsonb,
    response_revision integer not null default 0 check (response_revision >= 0),
    unique(student_id, set_key, attempt_number),
    check (deadline_at > started_at),
    check ((status = 'submitted' and submitted_at is not null and result is not null)
        or (status = 'in_progress' and submitted_at is null and result is null)),
    check (result is null or jsonb_typeof(result) = 'object')
);
create unique index gat_test_one_open on gat_test_sessions(student_id)
    where status = 'in_progress';
create index gat_test_student on gat_test_sessions(student_id, started_at desc);

create table gat_test_session_keys (
    student_id uuid not null references auth.users(id) on delete cascade,
    idempotency_key text not null check (length(idempotency_key) between 1 and 200),
    session_id uuid not null references gat_test_sessions(id) on delete cascade,
    primary key(student_id, idempotency_key)
);
create table gat_test_responses (
    session_id uuid not null references gat_test_sessions(id) on delete cascade,
    position smallint not null check (position > 0),
    choice_key text not null check (choice_key ~ '^[A-H]$'),
    saved_at timestamptz not null default clock_timestamp(),
    primary key(session_id, position)
);
create table gat_test_save_keys (
    session_id uuid not null references gat_test_sessions(id) on delete cascade,
    idempotency_key text not null check (length(idempotency_key) between 1 and 200),
    request_sha256 text not null check (request_sha256 ~ '^[0-9a-f]{64}$'),
    receipt jsonb not null check (jsonb_typeof(receipt) = 'object'),
    primary key(session_id, idempotency_key)
);

-- Untimed practice --------------------------------------------------------------------------

create table gat_practice_sessions (
    id uuid primary key default gen_random_uuid(),
    student_id uuid not null references auth.users(id) on delete cascade,
    type_key text not null,
    type_name text not null,
    status text not null default 'in_progress' check (status in ('in_progress', 'completed')),
    started_at timestamptz not null default clock_timestamp(),
    completed_at timestamptz,
    check ((status = 'completed') = (completed_at is not null))
);
create unique index gat_practice_one_open on gat_practice_sessions(student_id, type_key)
    where status = 'in_progress';
create index gat_practice_student on gat_practice_sessions(student_id, started_at desc);

create table gat_practice_session_keys (
    student_id uuid not null references auth.users(id) on delete cascade,
    idempotency_key text not null check (length(idempotency_key) between 1 and 200),
    session_id uuid not null references gat_practice_sessions(id) on delete cascade,
    primary key(student_id, idempotency_key)
);
create table gat_practice_items (
    session_id uuid not null references gat_practice_sessions(id) on delete cascade,
    position smallint not null check (position > 0),
    question_version_id uuid not null references gat_bank_question_versions(id) on delete restrict,
    choice_key text check (choice_key ~ '^[A-H]$'),
    is_correct boolean,
    answered_at timestamptz,
    primary key(session_id, position),
    unique(session_id, question_version_id),
    check ((choice_key is null) = (is_correct is null) and (choice_key is null) = (answered_at is null))
);

-- Guards ------------------------------------------------------------------------------------

create function guard_gat_bank_version() returns trigger language plpgsql as $$
begin
    if (to_jsonb(new) - 'is_current' - 'status') is distinct from
       (to_jsonb(old) - 'is_current' - 'status') then
        raise exception 'GAT content revisions are immutable; create a new revision';
    end if;
    if new.status <> old.status and (old.status, new.status) not in
        (('draft', 'published'), ('published', 'retired')) then
        raise exception 'GAT content can only be published once and then retired';
    end if;
    return new;
end;
$$;
create trigger gat_bank_question_guard before update on gat_bank_question_versions
    for each row execute function guard_gat_bank_version();
create trigger gat_bank_set_guard before update on gat_bank_set_versions
    for each row execute function guard_gat_bank_version();

create function reject_gat_bank_mutation() returns trigger language plpgsql as $$
begin
    raise exception 'GAT content records are immutable; create a new revision';
end;
$$;
create trigger gat_bank_question_keep before delete on gat_bank_question_versions
    for each row execute function reject_gat_bank_mutation();
create trigger gat_bank_set_keep before delete on gat_bank_set_versions
    for each row execute function reject_gat_bank_mutation();
create trigger gat_bank_assets_keep before update or delete on gat_bank_assets
    for each row execute function reject_gat_bank_mutation();
create trigger gat_bank_set_items_keep before update or delete on gat_bank_set_items
    for each row execute function reject_gat_bank_mutation();

create function guard_gat_test_session() returns trigger language plpgsql as $$
begin
    if old.status = 'submitted' and new is distinct from old then
        raise exception 'Submitted GAT evidence is immutable';
    end if;
    return new;
end;
$$;
create trigger gat_test_session_guard before update on gat_test_sessions
    for each row execute function guard_gat_test_session();

create function guard_gat_practice_answer() returns trigger language plpgsql as $$
begin
    if old.choice_key is not null and new is distinct from old then
        raise exception 'Answered GAT practice items are final';
    end if;
    return new;
end;
$$;
create trigger gat_practice_answer_guard before update on gat_practice_items
    for each row execute function guard_gat_practice_answer();

alter table gat_bank_question_versions enable row level security;
alter table gat_bank_assets enable row level security;
alter table gat_bank_set_versions enable row level security;
alter table gat_bank_set_items enable row level security;
alter table gat_test_sessions enable row level security;
alter table gat_test_session_keys enable row level security;
alter table gat_test_responses enable row level security;
alter table gat_test_save_keys enable row level security;
alter table gat_practice_sessions enable row level security;
alter table gat_practice_session_keys enable row level security;
alter table gat_practice_items enable row level security;
revoke all on gat_bank_question_versions, gat_bank_assets, gat_bank_set_versions,
    gat_bank_set_items, gat_test_sessions, gat_test_session_keys, gat_test_responses,
    gat_test_save_keys, gat_practice_sessions, gat_practice_session_keys, gat_practice_items
    from public, anon, authenticated;

commit;
