begin;

-- Bank transfer as an alternative to QRIS (19 Dec 2026), and a unique amount for every payment.
--
-- Staff choose one way to pay in Admin > Payments: the QRIS image, or a bank account. Bank details are typed in
-- Admin, never kept in code. Like every payment table, only the API (service role) reads or writes them; the
-- public payment page gets only what it shows through the API.

alter table payment_settings
    add column payment_method text not null default 'qris' check (payment_method in ('qris', 'bank_transfer')),
    add column bank_name text check (bank_name is null or length(btrim(bank_name)) between 1 and 80),
    -- Digits only; the API strips spaces and dashes.
    add column bank_account_number text check (bank_account_number is null or bank_account_number ~ '^[0-9]{5,30}$'),
    add column bank_account_holder text
        check (bank_account_holder is null or length(btrim(bank_account_holder)) between 1 and 120),
    -- Optional, for example "Account in the name of ..., NextScholar co-founder". Plain text.
    add column bank_note text check (bank_note is null or length(btrim(bank_note)) between 1 and 300),
    add constraint payment_settings_bank_complete check (
        payment_method <> 'bank_transfer'
        or (bank_name is not null and bank_account_number is not null and bank_account_holder is not null)
    );

-- Payments made by bank transfer say so.
alter table payment_requests drop constraint payment_requests_payment_method_check;
alter table payment_requests add constraint payment_requests_payment_method_check
    check (payment_method in ('qris', 'bank_transfer', 'overseas_transfer'));

-- The unique code (001-999) added to the price, so one bank statement line matches one family. amount_idr is the
-- exact amount the parent was asked to pay, code included. Null for payments made before codes, and for payments
-- staff record by hand.
alter table payment_requests add column amount_code smallint check (amount_code between 1 and 999);
create index payment_requests_amount_idx on payment_requests(amount_idr) where status = 'awaiting_approval';

-- A code is held for a parent from the moment the page shows the amount until they submit the payment, so two
-- families who pay at the same time never get the same amount. The browser keeps the hold's token; only its
-- digest is stored. Old holds are deleted by the payment housekeeping.
create table payment_amount_holds (
    id uuid primary key default gen_random_uuid(),
    hold_token_sha256 text not null unique check (hold_token_sha256 ~ '^[0-9a-f]{64}$'),
    plan_id uuid not null references payment_plans(id) on delete cascade,
    -- For an upgrade: the first payment of the plan it upgrades.
    upgrade_of uuid references payment_requests(id) on delete cascade,
    amount_code smallint not null check (amount_code between 1 and 999),
    amount_idr bigint not null check (amount_idr between 1000 and 100000000),
    expires_at timestamptz not null,
    used_at timestamptz,
    created_at timestamptz not null default now()
);
create index payment_amount_holds_open_idx on payment_amount_holds(expires_at) where used_at is null;

alter table payment_amount_holds enable row level security;
revoke all on payment_amount_holds from public, anon, authenticated;

commit;
