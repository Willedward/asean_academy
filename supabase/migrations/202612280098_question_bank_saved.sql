begin;

-- The question bank (25 Dec 2026): a learner can save (star) questions, and practise a set
-- they chose. Question keys are the catalogue's stable keys, which are unique across every
-- course; the API checks each key against the learner's bank before it writes.
create table learner_saved_questions (
    student_id uuid not null references auth.users(id) on delete cascade,
    question_key text not null check (question_key ~ '^[ngs][0-9]+-l[1-5]-[0-9]{2,4}$'),
    saved_at timestamptz not null default clock_timestamp(),
    primary key (student_id, question_key)
);

create index learner_saved_questions_student_saved_idx
    on learner_saved_questions(student_id, saved_at desc);

alter table learner_saved_questions enable row level security;
revoke all on learner_saved_questions from public, anon, authenticated;

comment on table learner_saved_questions is
    'Questions a learner starred in the question bank. Holds keys only, never content.';

-- A question bank set targets neither one lesson nor one unit: the learner picked its
-- questions (at most 10). Kept NOT VALID like the original, so old sessions never block.
alter table practice_sessions
    drop constraint practice_sessions_learning_scope_check;
alter table practice_sessions
    add constraint practice_sessions_learning_scope_check check (
        (
            scope->>'mode' in ('guided_practice', 'retry_review')
            and nullif(scope->>'lesson_key', '') is not null
            and not (scope ? 'unit_key')
        )
        or (
            scope->>'mode' = 'checkpoint'
            and nullif(scope->>'unit_key', '') is not null
            and not (scope ? 'lesson_key')
        )
        or (
            scope->>'mode' = 'question_bank'
            and not (scope ? 'lesson_key')
            and not (scope ? 'unit_key')
            and jsonb_typeof(scope->'question_keys') = 'array'
            and jsonb_array_length(scope->'question_keys') between 1 and 10
        )
    ) not valid;

comment on constraint practice_sessions_learning_scope_check on practice_sessions is
    'New learning sessions target one lesson, one unit checkpoint, or a question bank set the learner chose. Kept NOT VALID so historical pre-contract sessions do not block deployment.';

alter table session_questions
    drop constraint session_questions_selection_reason_check;
alter table session_questions
    add constraint session_questions_selection_reason_check check (
        selection_reason in (
            'required_retry', 'unseen', 'least_recently_attempted',
            'configured_lesson_pool', 'configured_checkpoint_pool', 'learner_selected'
        )
    );

commit;
