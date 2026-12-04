begin;

-- RLS ownership alone does not enforce withheld feedback or release/calibration gates.
-- These rows contain checker results, per-item correctness or unreleased provider output.
-- Learners must use the API's filtered, state-aware responses, including for their own rows.
revoke all on attempts,
    english_checkpoint_session_questions, english_checkpoint_attempts,
    english_diagnostic_session_questions, english_diagnostic_attempts,
    english_essay_provider_feedback, english_essay_provider_feedback_attempts
    from public, anon, authenticated;

grant all on attempts,
    english_checkpoint_session_questions, english_checkpoint_attempts,
    english_diagnostic_session_questions, english_diagnostic_attempts,
    english_essay_provider_feedback, english_essay_provider_feedback_attempts
    to service_role;

commit;
