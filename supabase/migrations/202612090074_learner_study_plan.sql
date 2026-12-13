begin;

-- The learner's study plan, so it follows them to another device. Monday first, 1 = a study day.
alter table learner_preferences
    add column study_days text check (study_days ~ '^[01]{7}$'),
    add column study_mix text check (study_mix in ('balanced', 'maths', 'english'));

commit;
