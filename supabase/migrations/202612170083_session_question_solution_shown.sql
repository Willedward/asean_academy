begin;

-- Free plan: at the weekly worked-solution limit a student can still skip a question (it is recorded as given
-- up and comes back in review) but the solution is withheld. Only skips that showed the solution count.
alter table session_questions
    add column if not exists solution_shown boolean not null default true;

commit;
