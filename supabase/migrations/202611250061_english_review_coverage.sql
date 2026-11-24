begin;

-- Add review kinds only. No source publication or human decision is recorded.
alter table content_review_records drop constraint content_review_records_item_kind_check;
alter table content_review_records add constraint content_review_records_item_kind_check
    check (item_kind in ('course','lesson','question','tutor_grounding',
        'english_lesson','english_checkpoint_form','english_assessment_form',
        'english_passage','english_question','english_essay_prompt','english_essay_rubric'));
alter table content_lifecycle_requests drop constraint content_lifecycle_requests_item_kind_check;
alter table content_lifecycle_requests add constraint content_lifecycle_requests_item_kind_check
    check (item_kind in ('course','lesson','question','tutor_grounding',
        'english_lesson','english_checkpoint_form','english_assessment_form',
        'english_passage','english_question','english_essay_prompt','english_essay_rubric'));

commit;
