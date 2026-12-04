begin;

alter table english_essay_provider_feedback_attempts add column lease_expires_at timestamptz;
create index english_essay_provider_worker_queue on english_essay_provider_feedback_attempts
    (provider_name,model_name,status,created_at);
create index english_essay_provider_worker_expiry on english_essay_provider_feedback_attempts
    (lease_expires_at) where status='processing';

-- No attempts, provider credentials or release decisions are created here.
-- Legacy processing rows retain NULL expiry; the worker treats updated_at +
-- five minutes as their expiry when explicitly sweeping its own provider scope.

commit;
