begin;

-- Lesson chats (docs/plan/platform/LESSON_CHATBOT_PLAN_2026_12.md): a tutor session can belong to one
-- lesson instead of one practice question. Every existing session is a question chat.
alter table tutor_sessions
    add column anchor_kind text not null default 'question'
        check (anchor_kind in ('question', 'lesson')),
    alter column session_question_id drop not null,
    add constraint tutor_sessions_anchor_matches_question check (
        (anchor_kind = 'question') = (session_question_id is not null)
    );

-- One active lesson chat per learner and lesson version, like one active chat per practice question.
create unique index tutor_sessions_one_active_lesson_idx
    on tutor_sessions(student_id, lesson_version_id)
    where status = 'active' and anchor_kind = 'lesson';

comment on column tutor_sessions.anchor_kind is
    'question: pinned to session_question_id; lesson: pinned to lesson_version_id only, with no question.';

-- What each learner message was about, as the tutor labelled it (or the server's free pre-check did).
-- Stored on the assistant reply. Null on learner messages and on replies from before this migration.
alter table tutor_messages
    add column scope text check (
        scope is null
        or scope in ('this_lesson', 'earlier_topic', 'other_lesson', 'other_maths', 'not_maths', 'unsafe')
    ),
    add constraint tutor_messages_scope_on_assistant check (role = 'assistant' or scope is null);

-- Off-topic replies are fixed by the server: off_topic_redirected after the model labelled the message,
-- precheck_redirected when the pre-check answered without calling a model.
alter table tutor_messages drop constraint tutor_messages_safety_outcome_check;
alter table tutor_messages add constraint tutor_messages_safety_outcome_check check (
    safety_outcome in (
        'accepted', 'answer_leakage_blocked', 'provider_fallback',
        'off_topic_redirected', 'precheck_redirected'
    )
);

-- Strikes and the spam rules read one learner's messages today; the admin view counts off-topic
-- replies per learner per week. Counts only: no message text leaves the table for these.
create index tutor_messages_student_created_idx
    on tutor_messages(student_id, created_at desc);

comment on column tutor_messages.scope is
    'Assistant replies: this_lesson, earlier_topic, other_lesson, other_maths, not_maths or unsafe.';

commit;
