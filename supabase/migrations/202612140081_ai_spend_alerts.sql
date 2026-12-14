begin;

-- One row the first time in a month that the academy's spending on an AI feature reaches the
-- alert percent of that feature's monthly academy cap (ASEAN_ACADEMY_AI_SPEND_ALERT_PERCENT).
-- The primary key makes the warning email go out at most once per feature, month and percent.
-- Totals only: no student data.
create table ai_spend_alerts (
    feature text not null check (feature in ('tutor', 'essay_feedback')),
    usage_month date not null check (extract(day from usage_month) = 1),
    threshold_percent integer not null check (threshold_percent between 1 and 99),
    spent_micros_sgd bigint not null check (spent_micros_sgd >= 0),
    limit_micros_sgd bigint not null check (limit_micros_sgd > 0),
    created_at timestamptz not null default now(),
    primary key (feature, usage_month, threshold_percent)
);

alter table ai_spend_alerts enable row level security;
revoke all on ai_spend_alerts from public, anon, authenticated;

comment on table ai_spend_alerts is
    'Server-only record of the first monthly crossing of the AI spending alert percent per feature.';

commit;
