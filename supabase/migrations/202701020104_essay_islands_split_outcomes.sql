begin;

-- The Essay Writing chapters (e6-lesson-01 to e6-lesson-08) are spread over English modules
-- E6, E7 and E9 from 2 January 2027. The lessons keep their stable keys and outcome codes, so
-- the importer moves outcomes EW6.4 to EW6.8 into modules E7 and E9 as lesson codes E7.1 to
-- E7.3, E9.1 and E9.2, positions 1 to 3.
--
-- Modules E7 and E9 still hold the outcome rows of the old e7-lesson-* and e9-lesson-*
-- lessons (retired 25 December 2026) at those lesson codes and positions, and old question
-- revisions still point at them, so they cannot be deleted. Move them to positions above 100
-- so the new lessons can take codes and positions 1 to 3 without breaking
-- unique (module_id, lesson_code) or unique (module_id, position). Running this again changes
-- nothing.
update english_curriculum_outcomes as outcome
   set position = outcome.position + 100,
       lesson_code = module.module_code || '.' || (outcome.position + 100)
  from english_curriculum_modules as module
 where outcome.module_id = module.id
   and module.module_code in ('E7', 'E9')
   and outcome.lesson_key ~ '^e[79]-lesson-[0-9]{2}$'
   and outcome.position < 100;

commit;
