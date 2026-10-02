do $$ begin create type public.user_role as enum ('manager', 'staff'); exception when duplicate_object then null; end $$;
do $$ begin create type public.movement_type as enum ('stock_in', 'sale', 'damage', 'return', 'adjustment'); exception when duplicate_object then null; end $$;
do $$ begin create type public.proposal_status as enum ('pending', 'confirmed', 'cancelled', 'expired', 'rejected'); exception when duplicate_object then null; end $$;
do $$ begin create type public.alert_status as enum ('open', 'resolved', 'ignored'); exception when duplicate_object then null; end $$;

create table if not exists public.profiles (id uuid primary key references auth.users(id) on delete cascade, full_name text not null, role public.user_role not null default 'staff', is_active boolean not null default true, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table if not exists public.categories (id uuid primary key default gen_random_uuid(), name text not null unique, description text, is_active boolean not null default true, created_at timestamptz not null default now());
create table if not exists public.suppliers (id uuid primary key default gen_random_uuid(), name text not null, phone text, email text, address text, is_active boolean not null default true, created_at timestamptz not null default now());
create table if not exists public.products (id uuid primary key default gen_random_uuid(), sku text not null unique, name text not null, category_id uuid references public.categories(id), supplier_id uuid references public.suppliers(id), unit text not null default 'piece', cost_price numeric(12,2) not null default 0 check (cost_price >= 0), selling_price numeric(12,2) not null default 0 check (selling_price >= 0), reorder_level integer not null default 0 check (reorder_level >= 0), is_active boolean not null default true, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table if not exists public.inventory (product_id uuid primary key references public.products(id) on delete restrict, quantity integer not null default 0 check (quantity >= 0), updated_at timestamptz not null default now());
create table if not exists public.stock_movements (id uuid primary key default gen_random_uuid(), product_id uuid not null references public.products(id), supplier_id uuid references public.suppliers(id), created_by uuid not null references public.profiles(id), proposal_id uuid, movement_type public.movement_type not null, quantity integer not null check (quantity > 0), cost_price_snapshot numeric(12,2) not null, selling_price_snapshot numeric(12,2) not null, reason text not null, source text not null check (source in ('form','ai')), reference text, created_at timestamptz not null default now());
create table if not exists public.ai_conversations (id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id), agent_type public.user_role not null, created_at timestamptz not null default now(), ended_at timestamptz);
create table if not exists public.ai_messages (id uuid primary key default gen_random_uuid(), conversation_id uuid not null references public.ai_conversations(id) on delete cascade, sender_type text not null check (sender_type in ('user','assistant','system')), content text not null, tool_calls jsonb, created_at timestamptz not null default now());
create table if not exists public.stock_proposals (id uuid primary key default gen_random_uuid(), product_id uuid not null references public.products(id), supplier_id uuid references public.suppliers(id), requested_by uuid not null references public.profiles(id), conversation_id uuid references public.ai_conversations(id), movement_type public.movement_type not null, quantity integer not null check (quantity > 0), before_quantity integer not null check (before_quantity >= 0), expected_quantity integer not null check (expected_quantity >= 0), reason text not null, status public.proposal_status not null default 'pending', confirmation_token_hash text not null, expires_at timestamptz not null, confirmed_at timestamptz, confirmed_by uuid references public.profiles(id), created_at timestamptz not null default now());
create table if not exists public.audit_logs (id uuid primary key default gen_random_uuid(), actor_id uuid references public.profiles(id), action text not null, entity_type text not null, entity_id uuid not null, metadata jsonb not null default '{}', ip_address inet, created_at timestamptz not null default now());
create table if not exists public.low_stock_alerts (id uuid primary key default gen_random_uuid(), product_id uuid not null references public.products(id), threshold_at_alert integer not null, quantity_at_alert integer not null, status public.alert_status not null default 'open', notification_channel text not null default 'dashboard', notification_reference text, notified_at timestamptz, resolved_at timestamptz, created_at timestamptz not null default now());

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'stock_movements_proposal_fk'
      and conrelid = 'public.stock_movements'::regclass
  ) then
    alter table public.stock_movements
      add constraint stock_movements_proposal_fk
      foreign key (proposal_id) references public.stock_proposals(id);
  end if;
end;
$$;

create unique index if not exists one_open_alert_per_product on public.low_stock_alerts(product_id) where status = 'open';
create index if not exists stock_movements_product_date on public.stock_movements(product_id, created_at desc);
create index if not exists audit_logs_entity_date on public.audit_logs(entity_type, entity_id, created_at desc);
create index if not exists products_active on public.products(is_active);

alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.inventory enable row level security;
alter table public.stock_movements enable row level security;
alter table public.stock_proposals enable row level security;
alter table public.audit_logs enable row level security;
alter table public.low_stock_alerts enable row level security;

create or replace function public.is_manager() returns boolean language sql stable as $$ select exists(select 1 from public.profiles where id = auth.uid() and role = 'manager' and is_active); $$;
drop policy if exists profiles_self_or_manager on public.profiles;
drop policy if exists products_active_read on public.products;
drop policy if exists inventory_read on public.inventory;
drop policy if exists movements_read on public.stock_movements;
drop policy if exists proposals_owner_or_manager on public.stock_proposals;
drop policy if exists alerts_manager_read on public.low_stock_alerts;
drop policy if exists audit_manager_read on public.audit_logs;
create policy profiles_self_or_manager on public.profiles for select using (id = auth.uid() or public.is_manager());
create policy products_active_read on public.products for select using (is_active);
create policy inventory_read on public.inventory for select using (auth.uid() is not null);
create policy movements_read on public.stock_movements for select using (created_by = auth.uid() or public.is_manager());
create policy proposals_owner_or_manager on public.stock_proposals for select using (requested_by = auth.uid() or public.is_manager());
create policy alerts_manager_read on public.low_stock_alerts for select using (public.is_manager());
create policy audit_manager_read on public.audit_logs for select using (public.is_manager());

-- All writes are performed by FastAPI inside explicit transactions.
