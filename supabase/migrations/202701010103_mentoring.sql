-- Mentoring (25 Dec 2026): alumni mentors teach children one to one on Zoom or Google Meet links the team makes,
-- write a short report for the parent after each session, set homework inside the app and host the weekly live hour.
-- Families book from packs the team adds after payment. Nothing here is public: every table has row level security
-- on and no direct grants, like the parent tables. The API checks who may see what.
begin;

alter type academy_user_role add value if not exists 'mentor';

-- The team invites alumni by email. Only an invited email can become a mentor.
create table mentor_invites (
    id uuid primary key default gen_random_uuid(),
    email text not null check (email = lower(btrim(email)) and length(email) between 3 and 254),
    invited_by uuid references auth.users(id) on delete set null,
    created_at timestamptz not null default now(),
    accepted_at timestamptz,
    accepted_by uuid references auth.users(id) on delete set null,
    revoked_at timestamptz
);
create unique index mentor_invites_one_open on mentor_invites(email) where accepted_at is null and revoked_at is null;

create table mentors (
    id uuid primary key references auth.users(id) on delete cascade,
    status text not null default 'getting_ready' check (status in ('getting_ready', 'active', 'paused', 'left')),
    time_zone text not null default 'Asia/Singapore' check (length(time_zone) between 3 and 64),
    max_per_week smallint not null default 6 check (max_per_week between 1 and 30),
    taking_bookings boolean not null default true,
    room_provider text check (room_provider in ('zoom', 'meet')),
    room_link text check (room_link is null or (room_link ~ '^https://' and length(room_link) <= 300)),
    scholarship_confirmed_at timestamptz,
    call_done_at timestamptz,
    training jsonb not null default '{}'::jsonb check (jsonb_typeof(training) = 'object'),
    agreement_version text check (agreement_version is null or length(agreement_version) between 1 and 40),
    agreement_name text check (agreement_name is null or length(btrim(agreement_name)) between 2 and 80),
    agreement_signed_at timestamptz,
    activated_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    check ((agreement_signed_at is null) = (agreement_version is null))
);

-- Every profile edit is a new version. Families only ever see the latest approved one.
create table mentor_profile_versions (
    id bigint generated always as identity primary key,
    mentor_id uuid not null references mentors(id) on delete cascade,
    status text not null default 'draft' check (status in ('draft', 'pending', 'approved', 'returned')),
    fields jsonb not null check (jsonb_typeof(fields) = 'object'),
    photo_consent boolean not null default false,
    team_note text check (team_note is null or length(team_note) <= 500),
    created_at timestamptz not null default now(),
    submitted_at timestamptz,
    decided_at timestamptz,
    decided_by uuid references auth.users(id) on delete set null
);
create index mentor_profile_versions_mentor_idx on mentor_profile_versions(mentor_id, id desc);
create unique index mentor_profile_versions_one_open on mentor_profile_versions(mentor_id)
    where status in ('draft', 'pending');

-- Free times: 60 minute starts on each weekday (0 is Monday), in the mentor's own time zone.
create table mentor_weekly_slots (
    mentor_id uuid not null references mentors(id) on delete cascade,
    weekday smallint not null check (weekday between 0 and 6),
    starts_at time not null check (extract(minute from starts_at) in (0, 30) and extract(second from starts_at) = 0),
    primary key (mentor_id, weekday, starts_at)
);

create table mentor_away_days (
    mentor_id uuid not null references mentors(id) on delete cascade,
    day date not null,
    primary key (mentor_id, day)
);

-- A family's pack. The team adds it by hand after the family pays. Sessions belong to the child, not to one mentor.
create table mentoring_packs (
    id uuid primary key default gen_random_uuid(),
    student_id uuid not null references auth.users(id) on delete cascade,
    kind text not null check (kind in ('try1', 'pack4', 'pack8', 'pack12', 'interview')),
    sessions_total smallint not null check (sessions_total between 1 and 24),
    starts_on date not null,
    ends_on date not null,
    payment_reference text check (payment_reference is null or length(payment_reference) <= 80),
    added_by uuid references auth.users(id) on delete set null,
    created_at timestamptz not null default now(),
    revoked_at timestamptz,
    check (ends_on > starts_on)
);
create index mentoring_packs_student_idx on mentoring_packs(student_id, ends_on desc);

create table mentoring_sessions (
    id uuid primary key default gen_random_uuid(),
    student_id uuid not null references auth.users(id) on delete cascade,
    mentor_id uuid references mentors(id) on delete set null, -- null once the mentor deletes their account
    pack_id uuid not null references mentoring_packs(id) on delete cascade,
    starts_at timestamptz not null,
    minutes smallint not null default 60 check (minutes between 30 and 90),
    kind text not null default 'lesson' check (kind in ('lesson', 'interview')),
    family_note text check (family_note is null or length(family_note) <= 200),
    -- booked: coming up. taught, child_absent: used a session. mentor_absent, cancelled: gave it back.
    status text not null default 'booked'
        check (status in ('booked', 'taught', 'child_absent', 'mentor_absent', 'cancelled')),
    cancelled_by text check (cancelled_by in ('family', 'team')),
    moved_from timestamptz,
    booked_by uuid references auth.users(id) on delete set null,
    outcome_at timestamptz,
    created_at timestamptz not null default now(),
    check ((status = 'cancelled') = (cancelled_by is not null)),
    check ((status in ('booked', 'cancelled')) = (outcome_at is null))
);
create unique index mentoring_sessions_mentor_slot on mentoring_sessions(mentor_id, starts_at)
    where status in ('booked', 'taught', 'child_absent');
create unique index mentoring_sessions_student_slot on mentoring_sessions(student_id, starts_at)
    where status in ('booked', 'taught', 'child_absent');
create index mentoring_sessions_mentor_idx on mentoring_sessions(mentor_id, starts_at desc);
create index mentoring_sessions_student_idx on mentoring_sessions(student_id, starts_at desc);

create table mentoring_reports (
    id uuid primary key default gen_random_uuid(),
    session_id uuid not null unique references mentoring_sessions(id) on delete cascade,
    mentor_id uuid references mentors(id) on delete set null, -- null once the mentor deletes their account
    student_id uuid not null references auth.users(id) on delete cascade,
    status text not null default 'draft' check (status in ('draft', 'sent')),
    language text not null default 'en' check (language in ('en', 'id')),
    did text not null default '' check (length(did) <= 600),
    went_well text not null default '' check (length(went_well) <= 600),
    practise text not null default '' check (length(practise) <= 600),
    next_step text not null default '' check (length(next_step) <= 600),
    -- Interview sessions: five rows of 1 to 4 with a note, one thing to keep, three things to fix.
    score_sheet jsonb check (score_sheet is null or jsonb_typeof(score_sheet) = 'object'),
    updated_at timestamptz not null default now(),
    sent_at timestamptz,
    check ((status = 'sent') = (sent_at is not null))
);
create index mentoring_reports_student_idx on mentoring_reports(student_id, sent_at desc);

create table mentoring_homework (
    id uuid primary key default gen_random_uuid(),
    student_id uuid not null references auth.users(id) on delete cascade,
    mentor_id uuid references mentors(id) on delete set null, -- null once the mentor deletes their account
    session_id uuid references mentoring_sessions(id) on delete set null,
    kind text not null check (kind in ('lesson', 'practice', 'try_again')),
    lesson_key text check (lesson_key is null or length(lesson_key) <= 120),
    title text not null check (length(btrim(title)) between 1 and 160),
    note text check (note is null or length(note) <= 120),
    set_at timestamptz not null default now(),
    done_at timestamptz,
    check ((kind = 'try_again') = (lesson_key is null))
);
create index mentoring_homework_student_idx on mentoring_homework(student_id, set_at desc);

create table live_hours (
    id uuid primary key default gen_random_uuid(),
    starts_at timestamptz not null,
    minutes smallint not null default 60 check (minutes between 30 and 90),
    topic_en text not null check (length(btrim(topic_en)) between 1 and 120),
    topic_id text not null check (length(btrim(topic_id)) between 1 and 120),
    plan jsonb not null default '[]'::jsonb check (jsonb_typeof(plan) = 'array'),
    host_id uuid references mentors(id) on delete set null,
    room_link text check (room_link is null or (room_link ~ '^https://' and length(room_link) <= 300)),
    max_children smallint not null default 30 check (max_children between 1 and 100),
    status text not null default 'scheduled' check (status in ('scheduled', 'held', 'cancelled')),
    came smallint check (came is null or came between 0 and 100),
    host_note text check (host_note is null or length(host_note) <= 600),
    created_by uuid references auth.users(id) on delete set null,
    created_at timestamptz not null default now()
);
create index live_hours_starts_idx on live_hours(starts_at);

create table live_hour_signups (
    live_hour_id uuid not null references live_hours(id) on delete cascade,
    student_id uuid not null references auth.users(id) on delete cascade,
    questions jsonb not null default '[]'::jsonb check (jsonb_typeof(questions) = 'array' and jsonb_array_length(questions) <= 3),
    signed_up_at timestamptz not null default now(),
    primary key (live_hour_id, student_id)
);
create index live_hour_signups_student_idx on live_hour_signups(student_id);

-- A worry a mentor tells the team about. Never automatic: a mentor writes it.
create table mentor_concerns (
    id uuid primary key default gen_random_uuid(),
    mentor_id uuid not null references mentors(id) on delete cascade,
    session_id uuid references mentoring_sessions(id) on delete set null,
    student_id uuid references auth.users(id) on delete set null,
    kind text not null check (kind in ('child_safety', 'family', 'session', 'tech', 'other')),
    body text not null check (length(btrim(body)) between 5 and 2000),
    status text not null default 'open' check (status in ('open', 'closed')),
    team_note text check (team_note is null or length(team_note) <= 1000),
    created_at timestamptz not null default now(),
    closed_at timestamptz,
    check ((status = 'closed') = (closed_at is not null))
);
create index mentor_concerns_open_idx on mentor_concerns(status, created_at desc);

-- Private ratings: only the team sees them, and they are always optional.
create table mentoring_ratings (
    session_id uuid primary key references mentoring_sessions(id) on delete cascade,
    student_id uuid not null references auth.users(id) on delete cascade,
    guardian_id uuid references auth.users(id) on delete set null,
    skipped boolean not null default false,
    helpful smallint check (helpful between 1 and 5),
    book_again boolean,
    uncomfortable boolean,
    note text check (note is null or length(note) <= 500),
    created_at timestamptz not null default now(),
    check (skipped or (helpful is not null and book_again is not null and uncomfortable is not null))
);

-- Written reviews. Shown on a profile only after the team approves them. No star scores anywhere.
create table mentor_reviews (
    id uuid primary key default gen_random_uuid(),
    mentor_id uuid not null references mentors(id) on delete cascade,
    student_id uuid references auth.users(id) on delete set null,
    guardian_id uuid references auth.users(id) on delete set null,
    body text not null check (length(btrim(body)) between 10 and 600),
    language text not null default 'en' check (language in ('en', 'id')),
    by_line text not null check (length(by_line) between 3 and 80),
    status text not null default 'pending' check (status in ('pending', 'approved', 'hidden')),
    created_at timestamptz not null default now(),
    decided_at timestamptz
);
create index mentor_reviews_mentor_idx on mentor_reviews(mentor_id, status, created_at desc);

-- Pay: the counts come from sessions and live hours. The team marks each month checked, then paid.
create table mentor_pay_months (
    mentor_id uuid not null references mentors(id) on delete cascade,
    month date not null check (extract(day from month) = 1),
    status text not null check (status in ('checked', 'paid')),
    checked_at timestamptz not null default now(),
    paid_at timestamptz,
    check ((status = 'paid') = (paid_at is not null)),
    primary key (mentor_id, month)
);

-- Every time a mentor opens a child's details. The team can read it.
create table mentor_student_views (
    id bigint generated always as identity primary key,
    mentor_id uuid not null references mentors(id) on delete cascade,
    student_id uuid not null references auth.users(id) on delete cascade,
    what text not null check (what in ('student', 'session')),
    viewed_at timestamptz not null default now()
);
create index mentor_student_views_mentor_idx on mentor_student_views(mentor_id, viewed_at desc);
create index mentor_student_views_student_idx on mentor_student_views(student_id, viewed_at desc);

alter table mentor_invites enable row level security;
alter table mentors enable row level security;
alter table mentor_profile_versions enable row level security;
alter table mentor_weekly_slots enable row level security;
alter table mentor_away_days enable row level security;
alter table mentoring_packs enable row level security;
alter table mentoring_sessions enable row level security;
alter table mentoring_reports enable row level security;
alter table mentoring_homework enable row level security;
alter table live_hours enable row level security;
alter table live_hour_signups enable row level security;
alter table mentor_concerns enable row level security;
alter table mentoring_ratings enable row level security;
alter table mentor_reviews enable row level security;
alter table mentor_pay_months enable row level security;
alter table mentor_student_views enable row level security;
revoke all on mentor_invites, mentors, mentor_profile_versions, mentor_weekly_slots, mentor_away_days,
    mentoring_packs, mentoring_sessions, mentoring_reports, mentoring_homework, live_hours, live_hour_signups,
    mentor_concerns, mentoring_ratings, mentor_reviews, mentor_pay_months, mentor_student_views
    from public, anon, authenticated;

commit;
