begin;

-- A parent's deletion request must outlive the account it names, so staff can see it was
-- handled. Erasing the account now clears the student reference and keeps the request,
-- instead of deleting it with the account.
alter table guardian_deletion_requests drop constraint guardian_deletion_requests_student_id_fkey;
alter table guardian_deletion_requests alter column student_id drop not null;
alter table guardian_deletion_requests
    add constraint guardian_deletion_requests_student_id_fkey
    foreign key (student_id) references auth.users(id) on delete set null;

-- Closing a deletion request and changing the league switch are staff decisions too.
alter type beta_audit_event_type add value if not exists 'deletion_request_closed';
alter type beta_audit_event_type add value if not exists 'league_switch_changed';

commit;
