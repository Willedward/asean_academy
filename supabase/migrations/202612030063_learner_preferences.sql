begin;

-- A learner's own presentation choices for the Living Islands screens. Kept apart from
-- profiles, which also holds staff and the security-relevant role column. The API
-- validates every value (learner_preferences.py); these checks are the last line.
create table learner_preferences (
    student_id uuid primary key references auth.users(id) on delete cascade,
    -- Free text typed by a child: private to the learner, never shown in leagues or groups.
    hornbill_name text check (hornbill_name ~ '^[A-Za-z]+( [A-Za-z]+)*$'
        and length(hornbill_name) between 1 and 24),
    -- Null means the default look for the learner's track.
    look text check (look in ('explorer', 'focus')),
    focus_outfits boolean,
    test_month text check (test_month = 'unsure' or test_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
    -- Keys into server-held safe lists, never free text.
    league_nickname_key text check (league_nickname_key ~ '^[a-z]{1,24}-[a-z]{1,24}-[1-9][0-9]$'),
    avatar_key text check (avatar_key ~ '^[a-z]{1,24}$'),
    updated_at timestamptz not null default clock_timestamp()
);

alter table learner_preferences enable row level security;
revoke all on learner_preferences from public, anon, authenticated;

commit;
