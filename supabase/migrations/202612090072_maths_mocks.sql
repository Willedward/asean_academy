begin;
create table maths_mock_sessions (
    id uuid primary key,
    student_id uuid not null references profiles(id) on delete cascade,
    paper_key text not null check (paper_key ~ '^[a-z0-9-]{1,80}$'),
    snapshot jsonb not null,
    started_at timestamptz not null,
    deadline_at timestamptz not null check (deadline_at > started_at),
    status text not null default 'in_progress' check(status in ('in_progress','submitted')),
    answers jsonb not null default '{}',
    response_revision integer not null default 0 check(response_revision >= 0),
    submitted_at timestamptz,
    result jsonb,
    check ((status='submitted') = (submitted_at is not null and result is not null))
);
-- One open attempt per paper; a learner may have different papers in progress.
create unique index maths_mock_one_open on maths_mock_sessions(student_id,paper_key) where status='in_progress';
create index maths_mock_history on maths_mock_sessions(student_id,paper_key,started_at desc);
create table maths_mock_start_keys (
    student_id uuid not null references profiles(id) on delete cascade,
    request_key text not null,
    session_id uuid not null references maths_mock_sessions(id) on delete cascade,
    primary key(student_id,request_key)
);
create function protect_maths_mock_snapshot() returns trigger language plpgsql as $$
begin
    if new.id <> old.id or new.student_id <> old.student_id or new.paper_key <> old.paper_key
       or new.snapshot <> old.snapshot
       or new.started_at <> old.started_at or new.deadline_at <> old.deadline_at
       or (old.status='submitted' and new is distinct from old) then
        raise exception 'Maths mock snapshots and submitted results are immutable';
    end if;
    return new;
end;
$$;
create trigger maths_mock_snapshot_guard before update on maths_mock_sessions
for each row execute function protect_maths_mock_snapshot();
alter table maths_mock_sessions enable row level security;
alter table maths_mock_start_keys enable row level security;
revoke all on maths_mock_sessions, maths_mock_start_keys from anon, authenticated;
-- Answer specifications never leave the trusted API connection.
alter table content_review_records drop constraint content_review_records_item_kind_check;
alter table content_review_records add constraint content_review_records_item_kind_check check (item_kind in ('course','lesson','question','tutor_grounding','english_lesson','english_checkpoint_form','english_assessment_form','english_passage','english_question','english_essay_prompt','english_essay_rubric','gat_question','gat_set','mixed_island','maths_mock'));
alter table content_lifecycle_requests drop constraint content_lifecycle_requests_item_kind_check;
alter table content_lifecycle_requests add constraint content_lifecycle_requests_item_kind_check check (item_kind in ('course','lesson','question','tutor_grounding','english_lesson','english_checkpoint_form','english_assessment_form','english_passage','english_question','english_essay_prompt','english_essay_rubric','gat_question','gat_set','mixed_island','maths_mock'));
commit;
