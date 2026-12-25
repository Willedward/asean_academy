begin;

-- The Essay Writing island (25 December 2026) rewrote English lessons e6-lesson-01 to
-- e6-lesson-05 as revision 2, with new skills and new exit tickets. Progress states
-- proficient and mastered are sticky across lesson revisions, so credit earned on the old
-- revision 1 lessons would otherwise show the new chapters as done. Only rows still at
-- revision 1 are cleared: anyone who has already started revision 2 keeps that progress,
-- and running this again changes nothing. Practice sessions, attempts and checkpoint
-- history are kept.
delete from english_lesson_progress where lesson_key in ('e6-lesson-01', 'e6-lesson-02', 'e6-lesson-03', 'e6-lesson-04', 'e6-lesson-05') and lesson_revision < 2;

-- Queued retries for those lessons point at the retired revision 1 exit tickets, which have
-- no visible parallel form any more. Mark them resolved so no retry session is offered.
update english_retry_queue
   set state = 'resolved', resolved_at = now()
 where lesson_key in ('e6-lesson-01', 'e6-lesson-02', 'e6-lesson-03', 'e6-lesson-04', 'e6-lesson-05')
   and state = 'queued';

commit;
