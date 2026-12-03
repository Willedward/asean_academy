begin;

-- Synthetic-only storage. No production provider, price, grant or learner route is enabled.
create table payment_test_offers (
    offer_key text primary key,
    payload jsonb not null check (jsonb_typeof(payload) = 'object'),
    content_sha256 text not null check (content_sha256 ~ '^[0-9a-f]{64}$')
);
create table payment_test_orders (
    id uuid primary key,
    payer_id uuid not null references auth.users(id) on delete restrict,
    student_id uuid not null references auth.users(id) on delete restrict,
    idempotency_key text not null check (length(idempotency_key) between 1 and 120),
    offer_key text not null references payment_test_offers(offer_key) on delete restrict,
    provider text not null default 'development-fake' check (provider = 'development-fake'),
    provider_reference text not null unique,
    amount_idr bigint not null check (amount_idr between 1 and 1000000000),
    currency text not null check (currency = 'IDR'),
    status text not null check (status in ('pending','paid','failed','expired','cancelled','refunded','disputed')),
    created_at timestamptz not null,
    checkout_expires_at timestamptz not null,
    paid_at timestamptz,
    unique(payer_id,idempotency_key),
    unique(id,student_id),
    check (checkout_expires_at > created_at)
);
create table payment_test_events (
    event_id text primary key,
    order_id uuid not null references payment_test_orders(id) on delete restrict,
    content_sha256 text not null check (content_sha256 ~ '^[0-9a-f]{64}$'),
    reported_state text not null check (reported_state in ('pending','paid','failed','expired','cancelled','refunded','disputed')),
    occurred_at timestamptz not null,
    received_at timestamptz not null,
    resulting_state text not null,
    source text not null check (source in ('notification','reconciliation'))
);
create table payment_test_entitlements (
    order_id uuid primary key,
    student_id uuid not null,
    capabilities jsonb not null check (jsonb_typeof(capabilities) = 'array'),
    starts_at timestamptz not null,
    ends_at timestamptz not null,
    revoked_at timestamptz,
    foreign key(order_id,student_id) references payment_test_orders(id,student_id) on delete restrict,
    check (ends_at > starts_at)
);
create index payment_test_access on payment_test_entitlements(student_id,ends_at);

create function guard_payment_test_evidence() returns trigger language plpgsql as $$
begin
    raise exception 'Payment test offers and receipts are immutable';
end;
$$;
create trigger payment_test_offer_immutable before update or delete on payment_test_offers
    for each row execute function guard_payment_test_evidence();
create trigger payment_test_event_immutable before update or delete on payment_test_events
    for each row execute function guard_payment_test_evidence();

alter table payment_test_offers enable row level security;
alter table payment_test_orders enable row level security;
alter table payment_test_events enable row level security;
alter table payment_test_entitlements enable row level security;
revoke all on payment_test_offers,payment_test_orders,payment_test_events,payment_test_entitlements
    from public,anon,authenticated;

commit;
