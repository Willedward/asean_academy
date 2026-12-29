begin;

-- "Try a free lesson": one short lesson a visitor takes before anyone has an account.
-- No name, email or number is kept. The browser holds a random token; only its hash is stored here.
-- The short claim code lets the new student's account pick the lesson up once it exists.
create table guest_lesson_attempts (
    id uuid primary key default gen_random_uuid(),
    token_sha256 text not null unique check (token_sha256 ~ '^[0-9a-f]{64}$'),
    claim_code_sha256 text not null unique check (claim_code_sha256 ~ '^[0-9a-f]{64}$'),
    level text not null check (level in ('sec1', 'sec3')),
    plan_version text not null check (length(plan_version) between 1 and 40),
    lesson_key text not null check (lesson_key ~ '^[a-z0-9-]{1,80}$'),
    lesson_revision integer not null check (lesson_revision > 0),
    lang text not null check (lang in ('en', 'id')),
    -- Per question: revision, counted attempts, unread answers, status. Never the learner's typed answers.
    questions jsonb not null,
    sections_read text[] not null default array[]::text[],
    status text not null default 'in_progress' check (status in ('in_progress', 'finished', 'claimed')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    finished_at timestamptz,
    -- The token answers for a day; the claim code for a week. Unclaimed rows are erased after that.
    expires_at timestamptz not null,
    claim_expires_at timestamptz not null,
    student_id uuid references auth.users(id) on delete cascade,
    claimed_at timestamptz,
    ip_sha256 text check (ip_sha256 is null or ip_sha256 ~ '^[0-9a-f]{64}$'),
    check ((status = 'claimed') = (student_id is not null and claimed_at is not null)),
    check (status = 'in_progress' or finished_at is not null)
);

create index guest_lesson_attempts_cleanup_idx on guest_lesson_attempts(claim_expires_at)
    where status <> 'claimed';
create index guest_lesson_attempts_student_idx on guest_lesson_attempts(student_id)
    where student_id is not null;

-- Web Push for the daily study reminder. One row per browser the learner allowed.
create table push_subscriptions (
    id uuid primary key default gen_random_uuid(),
    student_id uuid not null references auth.users(id) on delete cascade,
    endpoint text not null unique check (endpoint ~ '^https://' and length(endpoint) <= 1000),
    p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{80,100}$'),
    auth_secret text not null check (auth_secret ~ '^[A-Za-z0-9_-]{16,32}$'),
    created_at timestamptz not null default now(),
    last_sent_at timestamptz,
    failure_count integer not null default 0 check (failure_count >= 0)
);

create index push_subscriptions_student_idx on push_subscriptions(student_id);

-- The learner's own reminder choice. Days come from learner_preferences.study_days when set.
create table study_reminders (
    student_id uuid primary key references auth.users(id) on delete cascade,
    enabled boolean not null default false,
    -- Children's quiet hours: only between 07:00 and 20:30, learner time.
    remind_at time not null default '19:00' check (remind_at between '07:00' and '20:30'),
    last_sent_on date,
    updated_at timestamptz not null default now()
);

alter table guest_lesson_attempts enable row level security;
alter table push_subscriptions enable row level security;
alter table study_reminders enable row level security;
revoke all on guest_lesson_attempts, push_subscriptions, study_reminders from public, anon, authenticated;

commit;
