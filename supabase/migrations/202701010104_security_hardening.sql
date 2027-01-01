begin;

-- Security audit, January 2027.
--
-- H1: engagement_completion_candidates is a plain view, so it ran as its owner and skipped the RLS on the
-- session tables underneath. Hosted Supabase grants new public objects to anon and authenticated by default,
-- so anyone with the publishable key could read every student's completed sessions. It now runs with the
-- caller's rights, and only the service role may read it.
alter view engagement_completion_candidates set (security_invoker = true);
revoke all on engagement_completion_candidates from public, anon, authenticated;
grant select on engagement_completion_candidates to service_role;

-- Supabase advisor "Function Search Path Mutable": every public function gets a fixed search_path, so a
-- caller's search_path cannot swap in other tables or functions. All of these are trigger functions that
-- use only public tables, pg_catalog and schema-qualified auth.* names.
alter function set_question_bank_updated_at() set search_path = public, pg_temp;
alter function reject_attempt_mutation() set search_path = public, pg_temp;
alter function reject_mastery_event_mutation() set search_path = public, pg_temp;
alter function reject_beta_audit_event_mutation() set search_path = public, pg_temp;
alter function reject_content_workflow_mutation() set search_path = public, pg_temp;
alter function reject_api_security_event_mutation() set search_path = public, pg_temp;
alter function reject_diagnostic_result_mutation() set search_path = public, pg_temp;
alter function reject_diagnostic_reset_mutation() set search_path = public, pg_temp;
alter function enforce_diagnostic_question_isolation() set search_path = public, pg_temp;
alter function enforce_learning_pool_question_isolation() set search_path = public, pg_temp;
alter function reject_tutor_message_mutation() set search_path = public, pg_temp;
alter function reject_tutor_usage_event_mutation() set search_path = public, pg_temp;
alter function reject_tutor_evaluation_mutation() set search_path = public, pg_temp;
alter function reject_english_learning_evidence_mutation() set search_path = public, pg_temp;
alter function protect_english_essay_rubric_revision() set search_path = public, pg_temp;
alter function protect_english_essay_prompt_revision() set search_path = public, pg_temp;
alter function protect_english_essay_draft_identity() set search_path = public, pg_temp;
alter function validate_english_essay_submission_snapshot() set search_path = public, pg_temp;
alter function protect_english_essay_submission() set search_path = public, pg_temp;
alter function validate_english_essay_self_review() set search_path = public, pg_temp;
alter function protect_english_essay_self_review() set search_path = public, pg_temp;
alter function validate_english_essay_marking_job() set search_path = public, pg_temp;
alter function validate_english_essay_marking_feedback() set search_path = public, pg_temp;
alter function protect_english_essay_marking_feedback() set search_path = public, pg_temp;
alter function validate_english_essay_feedback_reservation() set search_path = public, pg_temp;
alter function protect_english_essay_feedback_usage_event() set search_path = public, pg_temp;
alter function validate_english_essay_provider_feedback_attempt() set search_path = public, pg_temp;
alter function validate_english_essay_provider_feedback() set search_path = public, pg_temp;
alter function protect_english_essay_provider_feedback() set search_path = public, pg_temp;
alter function validate_english_essay_feedback_usefulness() set search_path = public, pg_temp;
alter function protect_english_essay_feedback_usefulness() set search_path = public, pg_temp;
alter function protect_english_essay_calibration_gate_report() set search_path = public, pg_temp;
alter function validate_english_essay_privacy_review() set search_path = public, pg_temp;
alter function validate_english_essay_feedback_release_event() set search_path = public, pg_temp;
alter function validate_english_essay_processing_consent_event() set search_path = public, pg_temp;
alter function protect_english_essay_release_evidence() set search_path = public, pg_temp;
alter function guard_gat_content_revision() set search_path = public, pg_temp;
alter function reject_gat_form_item_mutation() set search_path = public, pg_temp;
alter function guard_gat_completed_session() set search_path = public, pg_temp;
alter function guard_engagement_policy() set search_path = public, pg_temp;
alter function guard_engagement_account_policy() set search_path = public, pg_temp;
alter function guard_engagement_xp_evidence() set search_path = public, pg_temp;
alter function guard_payment_test_evidence() set search_path = public, pg_temp;
alter function capture_engagement_completion() set search_path = public, pg_temp;
alter function guard_engagement_delivery_evidence() set search_path = public, pg_temp;
alter function guard_engagement_delivery_activation() set search_path = public, pg_temp;
alter function validate_ai_provider_call_source() set search_path = public, pg_temp;
alter function validate_ai_provider_receipt() set search_path = public, pg_temp;
alter function guard_ai_provider_evidence() set search_path = public, pg_temp;
alter function guard_gat_bank_version() set search_path = public, pg_temp;
alter function reject_gat_bank_mutation() set search_path = public, pg_temp;
alter function guard_gat_test_session() set search_path = public, pg_temp;
alter function guard_gat_practice_answer() set search_path = public, pg_temp;
alter function protect_maths_mock_snapshot() set search_path = public, pg_temp;
alter function waitlist_consent_events_are_final() set search_path = public, pg_temp;
alter function guardian_consent_events_are_final() set search_path = public, pg_temp;
alter function validate_english_essay_calibration_bands() set search_path = public, pg_temp;
alter function payment_admin_events_are_final() set search_path = public, pg_temp;
alter function validate_english_essay_feedback_judgement() set search_path = public, pg_temp;

-- M2: a student or an academic admin can remove a parent's link; each removal is audited.
alter type beta_audit_event_type add value if not exists 'guardian_unlinked';

commit;
