begin;

-- The pay form's AI tutor tick is required only for the tutor tier now, so keep it on the
-- request: linking a parent records tutor consent only when that parent ticked the box.
alter table payment_requests add column if not exists agreed_tutor boolean not null default false;

-- Until this batch the pay form could not be sent without the tick, so every form submission
-- so far (not created by staff) was made with it.
update payment_requests
set agreed_tutor = true
where created_by is null and submitted_at is not null;

-- A closed deletion request keeps only what shows it was handled: no note, no guardian link
-- (and so no guardian email), once staff close it.
update guardian_deletion_requests
set note = null, guardian_id = null
where status <> 'open';

commit;
