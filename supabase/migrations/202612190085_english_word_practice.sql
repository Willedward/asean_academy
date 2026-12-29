begin;

-- Words: the daily word list (backend_resources/english/v1/word_list) and each learner's progress through it
-- (19 Dec 2026). Five new words a day in the list's theme sequence, then reviews 1, 3, 7 and 21 days after a
-- word is learned; a wrong review starts that word again at the 1-day step.

-- The list, imported by bootstrap with the rest of the English content. The API marks from the validated file;
-- this table keeps progress rows tied to real words.
create table english_word_list_entries (
    list_key text not null check (list_key ~ '^[a-z0-9][a-z0-9-]*$'),
    word_id text not null check (word_id ~ '^wl-[a-z]{3,6}-[0-9]{3}$'),
    list_revision integer not null check (list_revision > 0),
    theme_key text not null,
    -- Order in the daily sequence across the whole list (themes in order, each theme's sequence in order).
    position integer not null check (position >= 0),
    tier smallint not null check (tier between 1 and 3),
    word text not null check (length(word) between 1 and 80),
    payload jsonb not null,
    imported_at timestamptz not null default now(),
    primary key (list_key, word_id)
);

create table english_word_progress (
    student_id uuid not null references auth.users(id) on delete cascade,
    list_key text not null,
    word_id text not null,
    -- Reviews passed since the word was learned or last reset: 0 to 3 waiting for the next review, 4 = finished.
    step smallint not null default 0 check (step between 0 and 4),
    -- Days are the learner's calendar days (learner_clock.py).
    learned_on date not null,
    -- The day the review ladder counts from: the learning day, or the day of the last wrong review.
    ladder_from date not null,
    -- Null once the word has passed its 21-day review.
    due_on date,
    last_answered_on date not null,
    last_correct boolean not null,
    reviews_correct integer not null default 0 check (reviews_correct >= 0),
    reviews_wrong integer not null default 0 check (reviews_wrong >= 0),
    updated_at timestamptz not null default clock_timestamp(),
    primary key (student_id, list_key, word_id),
    foreign key (list_key, word_id) references english_word_list_entries(list_key, word_id) on delete restrict,
    check ((step = 4) = (due_on is null)),
    check (ladder_from >= learned_on and last_answered_on >= ladder_from)
);

create index english_word_progress_due on english_word_progress (student_id, list_key, due_on);
create index english_word_progress_learned on english_word_progress (student_id, list_key, learned_on);

alter table english_word_list_entries enable row level security;
alter table english_word_progress enable row level security;
revoke all on english_word_list_entries from public, anon, authenticated;
revoke all on english_word_progress from public, anon, authenticated;

-- Learners may read their own progress; only the API (service role) writes.
create policy english_word_progress_owner_read
on english_word_progress for select using (student_id = auth.uid());
grant select on english_word_progress to authenticated;

comment on table english_word_progress is
    'One row per learner and word: when it was learned and when its next review is due. Written by the API only.';

commit;
