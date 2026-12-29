begin;

-- A year-end mixed unit spans syllabus topics. Its lessons retain their outcome links.
alter table course_units alter column topic_id drop not null;
alter table course_units add constraint mixed_units_have_no_single_topic
    check ((topic_id is null) = (unit_key in ('g3-sec1-mixed', 'g3-sec2-mixed')));

alter table content_review_records drop constraint content_review_records_item_kind_check;
alter table content_review_records add constraint content_review_records_item_kind_check check (item_kind in ('course','lesson','question','tutor_grounding','english_lesson','english_checkpoint_form','english_assessment_form','english_passage','english_question','english_essay_prompt','english_essay_rubric','gat_question','gat_set','mixed_island'));
alter table content_lifecycle_requests drop constraint content_lifecycle_requests_item_kind_check;
alter table content_lifecycle_requests add constraint content_lifecycle_requests_item_kind_check check (item_kind in ('course','lesson','question','tutor_grounding','english_lesson','english_checkpoint_form','english_assessment_form','english_passage','english_question','english_essay_prompt','english_essay_rubric','gat_question','gat_set','mixed_island'));

commit;
