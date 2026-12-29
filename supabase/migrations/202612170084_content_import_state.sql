begin;

-- Deploys re-imported every course, lesson, English and GAT item on each build, even when nothing had
-- changed, which used most of the hosting bandwidth (17 Dec 2026). Bootstrap now records a fingerprint of
-- the content and the code that imports it, and skips the import when the fingerprint is unchanged.
create table if not exists content_import_state (
    id smallint primary key default 1 check (id = 1),
    fingerprint text not null,
    result jsonb not null,
    imported_at timestamptz not null default now()
);

alter table content_import_state enable row level security;
revoke all on content_import_state from public, anon, authenticated;

commit;
