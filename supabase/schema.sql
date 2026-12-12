-- Studio Foto Kalumbang: skema PostgreSQL (Supabase) untuk reservasi, kasir, OTS, dan loyalty.
-- Aman dijalankan ulang: tabel memakai IF NOT EXISTS dan seed memakai ON CONFLICT DO NOTHING.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Master data
-- ---------------------------------------------------------------------------

create table if not exists branches (
  id              uuid primary key default gen_random_uuid(),
  code            text not null unique,
  name            text not null,
  city            text not null,
  address         text not null,
  whatsapp_number text not null check (whatsapp_number ~ '^[0-9]{9,15}$'),
  is_active       boolean not null default true
);

create table if not exists studios (
  id                uuid primary key default gen_random_uuid(),
  branch_id         uuid not null references branches (id) on delete cascade,
  name              text not null,
  price_per_session integer not null check (price_per_session >= 0),
  unique (branch_id, name)
);

create table if not exists crews (
  id        uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches (id) on delete cascade,
  name      text not null,
  is_active boolean not null default true
);

create table if not exists members (
  id        uuid primary key default gen_random_uuid(),
  name      text not null,
  phone     text not null unique check (phone ~ '^[0-9]{9,15}$'),
  email     text not null unique check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  joined_at date not null default current_date
);

-- ---------------------------------------------------------------------------
-- Operasional kasir
-- ---------------------------------------------------------------------------

create table if not exists cashier_logs (
  id        uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches (id) on delete restrict,
  crew_id   uuid not null references crews (id) on delete restrict,
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  check (closed_at is null or closed_at >= opened_at)
);

-- Satu cabang hanya boleh punya satu shift kasir yang masih terbuka.
create unique index if not exists cashier_logs_one_open_per_branch
  on cashier_logs (branch_id) where closed_at is null;

-- ---------------------------------------------------------------------------
-- Transaksi booking & reschedule
-- ---------------------------------------------------------------------------

create table if not exists bookings (
  id             uuid primary key default gen_random_uuid(),
  invoice_no     text not null unique,
  branch_id      uuid not null references branches (id) on delete restrict,
  studio_id      uuid not null references studios (id) on delete restrict,
  customer_name  text not null,
  customer_phone text not null check (customer_phone ~ '^[0-9]{9,15}$'),
  total_customer integer not null check (total_customer between 1 and 50),
  booking_date   date not null,
  booking_time   time not null,
  -- Contoh: {"background": "Cream Archival", "props": ["Kursi Kayu"], "soft_file": "paid"}
  addons         jsonb not null default '{}'::jsonb,
  voucher_code   text,
  total_amount   integer not null check (total_amount >= 0),
  payment_method text not null check (payment_method in ('QRIS', 'Transfer VA', 'Tunai Kasir')),
  payment_status text not null default 'UNPAID' check (payment_status in ('PAID', 'UNPAID')),
  created_at     timestamptz not null default now()
);

-- Mencegah dua booking di studio, tanggal, dan jam yang sama (slot penuh).
create unique index if not exists bookings_unique_slot
  on bookings (studio_id, booking_date, booking_time);
create index if not exists bookings_branch_date_idx on bookings (branch_id, booking_date);

-- Studio harus milik cabang yang sama dengan booking.
create or replace function check_booking_studio_branch() returns trigger
language plpgsql as $$
begin
  if not exists (select 1 from studios where id = new.studio_id and branch_id = new.branch_id) then
    raise exception 'Studio % bukan milik cabang %', new.studio_id, new.branch_id;
  end if;
  return new;
end;
$$;

drop trigger if exists bookings_studio_branch_check on bookings;
create trigger bookings_studio_branch_check
  before insert or update of branch_id, studio_id on bookings
  for each row execute function check_booking_studio_branch();

create table if not exists reschedules (
  id            uuid primary key default gen_random_uuid(),
  booking_id    uuid not null references bookings (id) on delete cascade,
  old_studio_id uuid not null references studios (id) on delete restrict,
  old_date      date not null,
  old_time      time not null,
  new_studio_id uuid not null references studios (id) on delete restrict,
  new_date      date not null,
  new_time      time not null,
  has_bill      boolean not null default false,
  bill_amount   integer not null default 0 check (bill_amount >= 0),
  bill_status   text not null default 'PAID' check (bill_status in ('PAID', 'UNPAID')),
  notes         text not null default '',
  crew_id       uuid references crews (id) on delete set null,
  created_at    timestamptz not null default now(),
  -- "No Bill" berarti nominal 0; "HAS BILL" berarti nominal > 0.
  check ((has_bill and bill_amount > 0) or (not has_bill and bill_amount = 0)),
  check ((old_studio_id, old_date, old_time) is distinct from (new_studio_id, new_date, new_time))
);

create index if not exists reschedules_booking_idx on reschedules (booking_id);

-- ---------------------------------------------------------------------------
-- Transaksi On-The-Spot (pendapatan & pengeluaran)
-- ---------------------------------------------------------------------------

create table if not exists ots_transactions (
  id             uuid primary key default gen_random_uuid(),
  branch_id      uuid not null references branches (id) on delete restrict,
  reff_invoice   text not null unique,
  type           text not null check (type in ('INCOME', 'EXPENSE')),
  customer_name  text not null,
  amount         integer not null check (amount > 0),
  payment_method text not null check (payment_method in ('QRIS', 'Tunai', 'Transfer VA')),
  sale_date      timestamptz not null default now()
);

create index if not exists ots_branch_type_date_idx on ots_transactions (branch_id, type, sale_date);

-- ---------------------------------------------------------------------------
-- Hak akses dasar & Row Level Security
-- shortcut: prototype anon/authenticated policies, tighten to staff/admin roles once Supabase Auth is added.
-- ---------------------------------------------------------------------------

grant usage on schema public to anon, authenticated;
grant select, update on table branches to anon, authenticated;
grant select on table studios to anon, authenticated;
grant select, insert, update, delete on table
  crews, cashier_logs, members, bookings, reschedules, ots_transactions
  to anon, authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;

alter table branches         enable row level security;
alter table studios          enable row level security;
alter table crews            enable row level security;
alter table cashier_logs     enable row level security;
alter table members          enable row level security;
alter table bookings         enable row level security;
alter table reschedules      enable row level security;
alter table ots_transactions enable row level security;

drop policy if exists "public read active branches" on branches;
drop policy if exists "prototype anon read branches" on branches;
create policy "prototype anon read branches" on branches
  for select to anon, authenticated using (true);
drop policy if exists "prototype anon update branches" on branches;
create policy "prototype anon update branches" on branches
  for update to anon, authenticated using (true) with check (true);

drop policy if exists "public read studios of active branches" on studios;
drop policy if exists "prototype anon read studios" on studios;
create policy "prototype anon read studios" on studios
  for select to anon, authenticated using (true);

drop policy if exists "prototype anon all crews" on crews;
create policy "prototype anon all crews" on crews
  for all to anon, authenticated using (true) with check (true);

drop policy if exists "prototype anon all cashier_logs" on cashier_logs;
create policy "prototype anon all cashier_logs" on cashier_logs
  for all to anon, authenticated using (true) with check (true);

drop policy if exists "prototype anon all members" on members;
create policy "prototype anon all members" on members
  for all to anon, authenticated using (true) with check (true);

drop policy if exists "prototype anon all bookings" on bookings;
create policy "prototype anon all bookings" on bookings
  for all to anon, authenticated using (true) with check (true);

drop policy if exists "prototype anon all reschedules" on reschedules;
create policy "prototype anon all reschedules" on reschedules
  for all to anon, authenticated using (true) with check (true);

drop policy if exists "prototype anon all ots_transactions" on ots_transactions;
create policy "prototype anon all ots_transactions" on ots_transactions
  for all to anon, authenticated using (true) with check (true);

-- ---------------------------------------------------------------------------
-- Seed data: Studio Foto Kalumbang (2 studio dalam 1 bangunan: Self Foto & Photobox)
-- UUID tetap supaya relasi antar tabel konsisten saat dijalankan ulang.
-- ---------------------------------------------------------------------------

insert into branches (id, code, name, city, address, whatsapp_number, is_active) values
  ('11111111-1111-4111-8111-000000000001', 'KMB-01', 'Studio Foto Kalumbang', 'Kalumbang',
   'Studio Foto Kalumbang (Studio Self Foto & Studio Photobox dalam 1 Bangunan)', '6281200010001', true)
on conflict (id) do nothing;

insert into studios (id, branch_id, name, price_per_session) values
  ('22222222-2222-4222-8222-000000000001', '11111111-1111-4111-8111-000000000001', 'Studio Self Foto - Self Portrait', 55000),
  ('22222222-2222-4222-8222-000000000002', '11111111-1111-4111-8111-000000000001', 'Studio Self Foto - Self Landscape (Rame-Rame)', 160000),
  ('22222222-2222-4222-8222-000000000003', '11111111-1111-4111-8111-000000000001', 'Studio Photobox (Include 1x Cetak 4R)', 30000)
on conflict (id) do nothing;

insert into crews (id, branch_id, name, is_active) values
  ('33333333-3333-4333-8333-000000000001', '11111111-1111-4111-8111-000000000001', 'Crew Raka Pratama', true),
  ('33333333-3333-4333-8333-000000000002', '11111111-1111-4111-8111-000000000001', 'Crew Sinta Dewi', true),
  ('33333333-3333-4333-8333-000000000003', '11111111-1111-4111-8111-000000000001', 'Crew Bagas Adi', false)
on conflict (id) do nothing;

insert into cashier_logs (id, branch_id, crew_id, opened_at, closed_at) values
  ('44444444-4444-4444-8444-000000000001', '11111111-1111-4111-8111-000000000001', '33333333-3333-4333-8333-000000000002',
   '2026-12-11 08:45:00+07', '2026-12-11 15:00:00+07'),
  ('44444444-4444-4444-8444-000000000002', '11111111-1111-4111-8111-000000000001', '33333333-3333-4333-8333-000000000001',
   '2026-12-12 08:50:00+07', null)
on conflict (id) do nothing;

insert into members (id, name, phone, email, joined_at) values
  ('55555555-5555-4555-8555-000000000001', 'Anggota Studio 01', '081290001101', 'anggota01@kalumbangstudio.id', '2026-09-14'),
  ('55555555-5555-4555-8555-000000000002', 'Anggota Studio 02', '081290001102', 'anggota02@kalumbangstudio.id', '2026-10-22'),
  ('55555555-5555-4555-8555-000000000003', 'Anggota Studio 03', '081290001103', 'anggota03@kalumbangstudio.id', '2026-11-05')
on conflict (id) do nothing;

insert into bookings (id, invoice_no, branch_id, studio_id, customer_name, customer_phone, total_customer,
                      booking_date, booking_time, addons, voucher_code, total_amount, payment_method, payment_status) values
  ('66666666-6666-4666-8666-000000000001', 'INV/20261212/0101',
   '11111111-1111-4111-8111-000000000001', '22222222-2222-4222-8222-000000000001',
   'Pelanggan Self Portrait 01', '081200000101', 2, '2026-12-12', '10:00',
   '{"background": "Cream Archival", "props": ["Kursi Kayu & Bangku Bertingkat"], "soft_file": "free"}',
   null, 65000, 'QRIS', 'PAID'),
  ('66666666-6666-4666-8666-000000000002', 'INV/20261212/0102',
   '11111111-1111-4111-8111-000000000001', '22222222-2222-4222-8222-000000000002',
   'Reservasi Rame-Rame 02', '081200000102', 6, '2026-12-12', '14:00',
   '{"background": "Terracotta Textured Canvas", "props": ["Kursi Kayu & Bangku Bertingkat", "Buket Bunga Kering Studio"], "soft_file": "paid"}',
   'STUDIO15K', 210000, 'Transfer VA', 'UNPAID'),
  ('66666666-6666-4666-8666-000000000003', 'INV/20261212/0103',
   '11111111-1111-4111-8111-000000000001', '22222222-2222-4222-8222-000000000003',
   'Pelanggan Photobox 03', '081200000103', 2, '2026-12-12', '19:00',
   '{"background": "Cream Archival", "props": [], "soft_file": "free"}',
   null, 30000, 'Tunai Kasir', 'PAID')
on conflict (id) do nothing;

insert into reschedules (id, booking_id, old_studio_id, old_date, old_time, new_studio_id, new_date, new_time,
                         has_bill, bill_amount, bill_status, notes, crew_id, created_at) values
  ('77777777-7777-4777-8777-000000000001', '66666666-6666-4666-8666-000000000002',
   '22222222-2222-4222-8222-000000000001', '2026-12-12', '11:00',
   '22222222-2222-4222-8222-000000000002', '2026-12-12', '14:00',
   true, 105000, 'UNPAID', 'Upgrade dari Self Portrait ke Self Landscape rame-rame.',
   '33333333-3333-4333-8333-000000000002', '2026-12-12 10:30:00+07')
on conflict (id) do nothing;

insert into ots_transactions (id, branch_id, reff_invoice, type, customer_name, amount, payment_method, sale_date) values
  ('88888888-8888-4888-8888-000000000001', '11111111-1111-4111-8111-000000000001', 'INV/OTS-IN/20261212/01',
   'INCOME', 'Walk-in Photobox 4R 01', 30000, 'QRIS', '2026-12-12 10:35:00+07'),
  ('88888888-8888-4888-8888-000000000002', '11111111-1111-4111-8111-000000000001', 'INV/OTS-IN/20261212/02',
   'INCOME', 'Walk-in Self Portrait 02', 55000, 'Tunai', '2026-12-12 11:20:00+07'),
  ('88888888-8888-4888-8888-000000000004', '11111111-1111-4111-8111-000000000001', 'INV/OTS-OUT/20261212/01',
   'EXPENSE', 'Kertas Cetak 4R Photobox', 45000, 'Tunai', '2026-12-12 08:50:00+07')
on conflict (id) do nothing;
