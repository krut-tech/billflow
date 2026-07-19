-- ============================================================
-- BILLFLOW — Multi-Tenant SaaS Billing/POS/Inventory Schema
-- Postgres + Supabase (Auth, RLS, Storage-ready)
-- ============================================================
-- Design principles:
-- 1. Every business-data table has tenant_id -> hard isolation via RLS.
-- 2. auth.users -> profiles (1:1), profiles -> tenant_users (N:M role mapping)
--    so a user could theoretically belong to >1 tenant (e.g. accountant).
-- 3. All money columns are NUMERIC(14,2). All ids are UUID.
-- 4. updated_at auto-maintained by trigger. created_by/updated_by tracked.
-- 5. Soft delete via deleted_at where destructive actions are common.
-- ============================================================

create extension if not exists "uuid-ossp";
create extension if not exists "pgcrypto";

-- ============================================================
-- ENUMS
-- ============================================================
create type user_role as enum ('owner', 'manager', 'cashier', 'staff', 'super_admin');
create type subscription_plan as enum ('free', 'starter', 'business', 'enterprise');
create type subscription_status as enum ('trialing', 'active', 'past_due', 'canceled', 'expired');
create type payment_method as enum ('cash', 'card', 'upi', 'wallet', 'bank_transfer', 'credit');
create type invoice_status as enum ('draft', 'unpaid', 'partially_paid', 'paid', 'void', 'refunded');
create type stock_movement_type as enum ('purchase_in', 'sale_out', 'return_in', 'return_out', 'adjustment', 'transfer_in', 'transfer_out');
create type purchase_status as enum ('draft', 'ordered', 'received', 'partially_received', 'cancelled');
create type expense_status as enum ('pending', 'approved', 'paid');
create type notification_type as enum ('low_stock', 'new_order', 'payment', 'subscription', 'system');
create type ticket_status as enum ('open', 'in_progress', 'resolved', 'closed');

-- ============================================================
-- CORE: TENANTS (businesses) & PLATFORM USERS
-- ============================================================
create table tenants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique not null,
  business_type text, -- grocery, restaurant, clothing, etc.
  logo_url text,
  gstin text,
  currency text not null default 'INR',
  timezone text not null default 'Asia/Kolkata',
  language text not null default 'en',
  address jsonb default '{}',
  invoice_prefix text default 'INV',
  invoice_counter integer default 0,
  theme jsonb default '{"mode":"light"}',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- profiles mirrors auth.users, 1:1
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  avatar_url text,
  is_super_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- N:M user <-> tenant with role
create table tenant_users (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  role user_role not null default 'staff',
  permissions jsonb default '{}', -- fine-grained overrides
  is_active boolean not null default true,
  invited_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  unique (tenant_id, user_id)
);

create index idx_tenant_users_tenant on tenant_users(tenant_id);
create index idx_tenant_users_user on tenant_users(user_id);

-- ============================================================
-- SUBSCRIPTIONS / PLANS (SaaS billing for tenants)
-- ============================================================
create table plans (
  id uuid primary key default gen_random_uuid(),
  code subscription_plan not null unique,
  name text not null,
  price_monthly numeric(10,2) not null default 0,
  price_yearly numeric(10,2) not null default 0,
  max_users integer,
  max_products integer,
  max_invoices_per_month integer,
  features jsonb default '[]',
  is_active boolean not null default true
);

create table subscriptions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  plan_id uuid not null references plans(id),
  status subscription_status not null default 'trialing',
  razorpay_customer_id text,
  razorpay_subscription_id text,
  current_period_start timestamptz,
  current_period_end timestamptz,
  trial_ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_subscriptions_tenant on subscriptions(tenant_id);

-- ============================================================
-- CATALOG: CATEGORIES / BRANDS / UNITS / PRODUCTS
-- ============================================================
create table categories (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  name text not null,
  parent_id uuid references categories(id),
  created_at timestamptz not null default now(),
  unique (tenant_id, name)
);

create table brands (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  unique (tenant_id, name)
);

create table units (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  name text not null, -- pcs, kg, litre, box
  short_code text not null,
  unique (tenant_id, name)
);

create table products (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  name text not null,
  description text,
  category_id uuid references categories(id),
  brand_id uuid references brands(id),
  unit_id uuid references units(id),
  sku text,
  barcode text,
  hsn_code text,
  gst_rate numeric(5,2) default 0,
  purchase_price numeric(14,2) not null default 0,
  selling_price numeric(14,2) not null default 0,
  mrp numeric(14,2),
  current_stock numeric(14,3) not null default 0,
  low_stock_threshold numeric(14,3) default 5,
  track_inventory boolean not null default true,
  images jsonb default '[]',
  is_active boolean not null default true,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (tenant_id, sku)
);

create index idx_products_tenant on products(tenant_id) where deleted_at is null;
create index idx_products_barcode on products(tenant_id, barcode);
create index idx_products_name_trgm on products using gin (name gin_trgm_ops);

create table product_variants (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  variant_name text not null, -- e.g. "Red / XL"
  sku text,
  barcode text,
  additional_price numeric(14,2) default 0,
  stock numeric(14,3) not null default 0,
  is_active boolean not null default true
);

create index idx_variants_product on product_variants(product_id);

-- ============================================================
-- CUSTOMERS & SUPPLIERS
-- ============================================================
create table customers (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  name text not null,
  phone text,
  email text,
  gstin text,
  address jsonb default '{}',
  outstanding_balance numeric(14,2) not null default 0,
  reward_points integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index idx_customers_tenant on customers(tenant_id) where deleted_at is null;
create index idx_customers_phone on customers(tenant_id, phone);

create table suppliers (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  name text not null,
  phone text,
  email text,
  gstin text,
  address jsonb default '{}',
  outstanding_balance numeric(14,2) not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index idx_suppliers_tenant on suppliers(tenant_id) where deleted_at is null;

-- ============================================================
-- PURCHASES (Stock In)
-- ============================================================
create table purchase_orders (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  supplier_id uuid references suppliers(id),
  po_number text not null,
  status purchase_status not null default 'draft',
  subtotal numeric(14,2) not null default 0,
  tax_total numeric(14,2) not null default 0,
  discount_total numeric(14,2) not null default 0,
  grand_total numeric(14,2) not null default 0,
  paid_amount numeric(14,2) not null default 0,
  notes text,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, po_number)
);

create index idx_po_tenant on purchase_orders(tenant_id);

create table purchase_order_items (
  id uuid primary key default gen_random_uuid(),
  purchase_order_id uuid not null references purchase_orders(id) on delete cascade,
  product_id uuid not null references products(id),
  quantity numeric(14,3) not null,
  received_quantity numeric(14,3) not null default 0,
  unit_cost numeric(14,2) not null,
  tax_rate numeric(5,2) default 0,
  line_total numeric(14,2) not null
);

create index idx_po_items_po on purchase_order_items(purchase_order_id);

-- ============================================================
-- INVENTORY / STOCK MOVEMENTS (single source of truth for stock changes)
-- ============================================================
create table stock_movements (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  product_id uuid not null references products(id),
  variant_id uuid references product_variants(id),
  movement_type stock_movement_type not null,
  quantity numeric(14,3) not null, -- always positive; type dictates direction
  reference_table text, -- 'invoices' | 'purchase_orders' | 'stock_adjustments' | 'stock_transfers'
  reference_id uuid,
  notes text,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now()
);

create index idx_stock_movements_tenant_product on stock_movements(tenant_id, product_id);
create index idx_stock_movements_reference on stock_movements(reference_table, reference_id);

create table stock_transfers (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  from_location text,
  to_location text,
  status text not null default 'pending',
  created_by uuid references profiles(id),
  created_at timestamptz not null default now()
);

-- ============================================================
-- SALES / BILLING (POS)
-- ============================================================
create table invoices (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  invoice_number text not null,
  customer_id uuid references customers(id),
  status invoice_status not null default 'unpaid',
  subtotal numeric(14,2) not null default 0,
  discount_total numeric(14,2) not null default 0,
  tax_total numeric(14,2) not null default 0,
  round_off numeric(6,2) not null default 0,
  grand_total numeric(14,2) not null default 0,
  paid_amount numeric(14,2) not null default 0,
  due_amount numeric(14,2) not null default 0,
  coupon_code text,
  notes text,
  created_by uuid references profiles(id), -- cashier
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  voided_at timestamptz,
  unique (tenant_id, invoice_number)
);

create index idx_invoices_tenant_created on invoices(tenant_id, created_at desc);
create index idx_invoices_customer on invoices(customer_id);

create table invoice_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references invoices(id) on delete cascade,
  product_id uuid not null references products(id),
  variant_id uuid references product_variants(id),
  product_name_snapshot text not null, -- historical accuracy even if product renamed
  quantity numeric(14,3) not null,
  unit_price numeric(14,2) not null,
  discount numeric(14,2) not null default 0,
  tax_rate numeric(5,2) not null default 0,
  tax_amount numeric(14,2) not null default 0,
  line_total numeric(14,2) not null
);

create index idx_invoice_items_invoice on invoice_items(invoice_id);

create table payments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  invoice_id uuid references invoices(id) on delete cascade,
  method payment_method not null,
  amount numeric(14,2) not null,
  reference_no text,
  paid_at timestamptz not null default now(),
  created_by uuid references profiles(id)
);

create index idx_payments_invoice on payments(invoice_id);
create index idx_payments_tenant on payments(tenant_id);

create table coupons (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  code text not null,
  discount_type text not null default 'percentage', -- percentage | flat
  discount_value numeric(14,2) not null,
  min_purchase numeric(14,2) default 0,
  valid_from timestamptz,
  valid_until timestamptz,
  usage_limit integer,
  used_count integer not null default 0,
  is_active boolean not null default true,
  unique (tenant_id, code)
);

-- ============================================================
-- RETURNS / REFUNDS / EXCHANGE
-- ============================================================
create table sales_returns (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  invoice_id uuid not null references invoices(id),
  reason text,
  refund_amount numeric(14,2) not null default 0,
  refund_method payment_method,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now()
);

create table sales_return_items (
  id uuid primary key default gen_random_uuid(),
  sales_return_id uuid not null references sales_returns(id) on delete cascade,
  invoice_item_id uuid not null references invoice_items(id),
  quantity numeric(14,3) not null,
  amount numeric(14,2) not null
);

create table purchase_returns (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  purchase_order_id uuid not null references purchase_orders(id),
  reason text,
  refund_amount numeric(14,2) not null default 0,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now()
);

-- ============================================================
-- EXPENSES
-- ============================================================
create table expense_categories (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  name text not null,
  unique (tenant_id, name)
);

create table expenses (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  category_id uuid references expense_categories(id),
  title text not null,
  amount numeric(14,2) not null,
  status expense_status not null default 'pending',
  paid_via payment_method,
  expense_date date not null default current_date,
  notes text,
  attachment_url text,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now()
);

create index idx_expenses_tenant_date on expenses(tenant_id, expense_date desc);

-- ============================================================
-- ACCOUNTING: CASH BOOK / BANK BOOK / LEDGER
-- ============================================================
create table ledger_entries (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  entry_date date not null default current_date,
  account text not null, -- 'cash' | 'bank' | customer_id | supplier_id (polymorphic-ish, kept simple)
  entry_type text not null, -- 'debit' | 'credit'
  amount numeric(14,2) not null,
  description text,
  reference_table text,
  reference_id uuid,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now()
);

create index idx_ledger_tenant_date on ledger_entries(tenant_id, entry_date desc);

-- ============================================================
-- NOTIFICATIONS / ACTIVITY / AUDIT LOGS
-- ============================================================
create table notifications (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  user_id uuid references profiles(id), -- null = broadcast to whole tenant
  type notification_type not null,
  title text not null,
  message text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index idx_notifications_tenant_user on notifications(tenant_id, user_id, is_read);

create table activity_logs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  user_id uuid references profiles(id),
  action text not null, -- 'invoice.created', 'product.updated', etc.
  entity_table text,
  entity_id uuid,
  metadata jsonb default '{}',
  created_at timestamptz not null default now()
);

create index idx_activity_tenant_created on activity_logs(tenant_id, created_at desc);

create table audit_logs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references tenants(id) on delete cascade,
  user_id uuid references profiles(id),
  ip_address text,
  action text not null,
  old_values jsonb,
  new_values jsonb,
  created_at timestamptz not null default now()
);

-- ============================================================
-- SUPER ADMIN: SUPPORT TICKETS / ANNOUNCEMENTS
-- ============================================================
create table support_tickets (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references tenants(id) on delete cascade,
  raised_by uuid references profiles(id),
  subject text not null,
  description text,
  status ticket_status not null default 'open',
  priority text default 'normal',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text,
  audience text not null default 'all', -- 'all' | plan code | specific tenant
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ============================================================
-- TRIGGERS: updated_at maintenance
-- ============================================================
create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

do $$
declare t text;
begin
  for t in select unnest(array[
    'tenants','products','customers','purchase_orders','invoices',
    'subscriptions','profiles'
  ])
  loop
    execute format('create trigger trg_%I_updated_at before update on %I
      for each row execute function set_updated_at();', t, t);
  end loop;
end $$;

-- ============================================================
-- TRIGGER: keep products.current_stock in sync with stock_movements
-- ============================================================
create or replace function apply_stock_movement()
returns trigger as $$
declare
  delta numeric(14,3);
begin
  if new.movement_type in ('purchase_in','return_in','adjustment','transfer_in') then
    delta := new.quantity;
  else
    delta := -new.quantity;
  end if;

  -- 'adjustment' can be negative-intended; caller controls sign via quantity being negative if needed.
  if new.movement_type = 'adjustment' then
    delta := new.quantity;
  end if;

  update products
    set current_stock = current_stock + delta
    where id = new.product_id and tenant_id = new.tenant_id;

  if new.variant_id is not null then
    update product_variants set stock = stock + delta where id = new.variant_id;
  end if;

  return new;
end;
$$ language plpgsql;

create trigger trg_apply_stock_movement
  after insert on stock_movements
  for each row execute function apply_stock_movement();

-- ============================================================
-- TRIGGER: auto low-stock notification
-- ============================================================
create or replace function check_low_stock()
returns trigger as $$
begin
  if new.current_stock <= new.low_stock_threshold and new.track_inventory then
    insert into notifications (tenant_id, type, title, message)
    values (new.tenant_id, 'low_stock', 'Low stock: ' || new.name,
      new.name || ' is at ' || new.current_stock || ' units (threshold ' || new.low_stock_threshold || ')');
  end if;
  return new;
end;
$$ language plpgsql;

create trigger trg_check_low_stock
  after update of current_stock on products
  for each row execute function check_low_stock();

-- ============================================================
-- RLS: enable + tenant isolation policies
-- ============================================================
-- Helper: is the current auth.uid() a member of tenant_id, and what role?
create or replace function auth_tenant_ids()
returns setof uuid as $$
  select tenant_id from tenant_users where user_id = auth.uid() and is_active = true;
$$ language sql stable security definer;

create or replace function auth_is_super_admin()
returns boolean as $$
  select coalesce((select is_super_admin from profiles where id = auth.uid()), false);
$$ language sql stable security definer;

create or replace function auth_has_role(p_tenant_id uuid, p_roles user_role[])
returns boolean as $$
  select exists (
    select 1 from tenant_users
    where tenant_id = p_tenant_id and user_id = auth.uid()
      and is_active = true and role = any(p_roles)
  );
$$ language sql stable security definer;

-- Enable RLS everywhere
do $$
declare tbl text;
begin
  for tbl in select unnest(array[
    'tenants','profiles','tenant_users','plans','subscriptions',
    'categories','brands','units','products','product_variants',
    'customers','suppliers','purchase_orders','purchase_order_items',
    'stock_movements','stock_transfers','invoices','invoice_items',
    'payments','coupons','sales_returns','sales_return_items',
    'purchase_returns','expense_categories','expenses','ledger_entries',
    'notifications','activity_logs','audit_logs','support_tickets','announcements'
  ])
  loop
    execute format('alter table %I enable row level security;', tbl);
  end loop;
end $$;

-- tenants: members can read their own tenant; super admins read all
create policy tenants_select on tenants for select
  using (id in (select auth_tenant_ids()) or auth_is_super_admin());
create policy tenants_update on tenants for update
  using (auth_has_role(id, array['owner']::user_role[]) or auth_is_super_admin());

-- profiles: user can read/update own profile; teammates can view basic profile of same tenant
create policy profiles_select_self on profiles for select
  using (id = auth.uid() or auth_is_super_admin() or
    id in (select user_id from tenant_users where tenant_id in (select auth_tenant_ids())));
create policy profiles_update_self on profiles for update using (id = auth.uid());

-- tenant_users: visible to members of same tenant; only owner/manager can write
create policy tenant_users_select on tenant_users for select
  using (tenant_id in (select auth_tenant_ids()) or auth_is_super_admin());
create policy tenant_users_write on tenant_users for all
  using (auth_has_role(tenant_id, array['owner','manager']::user_role[]) or auth_is_super_admin())
  with check (auth_has_role(tenant_id, array['owner','manager']::user_role[]) or auth_is_super_admin());

-- plans: public read (needed for pricing page)
create policy plans_public_read on plans for select using (true);

-- Generic per-tenant policy generator for standard business tables
-- (read: any active tenant member; write: owner/manager/cashier per-table as needed)
do $$
declare tbl text;
begin
  for tbl in select unnest(array[
    'categories','brands','units','products','product_variants',
    'customers','suppliers','purchase_orders','purchase_order_items',
    'stock_movements','stock_transfers','invoices','invoice_items',
    'payments','coupons','sales_returns','sales_return_items',
    'purchase_returns','expense_categories','expenses','ledger_entries',
    'notifications','activity_logs','subscriptions'
  ])
  loop
    execute format($f$
      create policy %I_tenant_select on %I for select
        using (tenant_id in (select auth_tenant_ids()) or auth_is_super_admin());
    $f$, tbl, tbl);

    execute format($f$
      create policy %I_tenant_write on %I for insert
        with check (tenant_id in (select auth_tenant_ids()) or auth_is_super_admin());
    $f$, tbl, tbl);

    execute format($f$
      create policy %I_tenant_update on %I for update
        using (tenant_id in (select auth_tenant_ids()) or auth_is_super_admin());
    $f$, tbl, tbl);

    execute format($f$
      create policy %I_tenant_delete on %I for delete
        using (auth_has_role(tenant_id, array['owner','manager']::user_role[]) or auth_is_super_admin());
    $f$, tbl, tbl);
  end loop;
end $$;

-- audit_logs: read-only for owners, insert via service role / definer functions only
create policy audit_logs_select on audit_logs for select
  using (auth_has_role(tenant_id, array['owner']::user_role[]) or auth_is_super_admin());

-- support_tickets: tenant members can create/view their own; super admin sees all
create policy support_tickets_select on support_tickets for select
  using (tenant_id in (select auth_tenant_ids()) or auth_is_super_admin());
create policy support_tickets_insert on support_tickets for insert
  with check (tenant_id in (select auth_tenant_ids()));
create policy support_tickets_update on support_tickets for update
  using (auth_is_super_admin());

-- announcements: readable by all authenticated users
create policy announcements_select on announcements for select using (auth.role() = 'authenticated');
create policy announcements_write on announcements for all using (auth_is_super_admin());

-- ============================================================
-- SEED DATA: plans
-- ============================================================
insert into plans (code, name, price_monthly, price_yearly, max_users, max_products, max_invoices_per_month, features) values
('free', 'Free', 0, 0, 1, 50, 100, '["Basic Billing","1 User","50 Products"]'),
('starter', 'Starter', 499, 4990, 3, 500, 1000, '["POS Billing","Inventory","3 Users","Basic Reports"]'),
('business', 'Business', 1499, 14990, 10, 5000, 10000, '["Multi-user Roles","Accounting","AI Insights","GST Reports"]'),
('enterprise', 'Enterprise', 4999, 49990, null, null, null, '["Unlimited Everything","Priority Support","Custom Integrations"]')
on conflict (code) do nothing;

-- ============================================================
-- NEW TENANT SIGNUP HELPER (called from an Edge Function after auth.signUp)
-- Creates tenant + owner membership + free subscription atomically.
-- ============================================================
create or replace function create_tenant_with_owner(
  p_user_id uuid,
  p_tenant_name text,
  p_slug text,
  p_business_type text
) returns uuid as $$
declare
  v_tenant_id uuid;
  v_free_plan_id uuid;
begin
  insert into tenants (name, slug, business_type)
  values (p_tenant_name, p_slug, p_business_type)
  returning id into v_tenant_id;

  insert into tenant_users (tenant_id, user_id, role)
  values (v_tenant_id, p_user_id, 'owner');

  select id into v_free_plan_id from plans where code = 'free';

  insert into subscriptions (tenant_id, plan_id, status, trial_ends_at)
  values (v_tenant_id, v_free_plan_id, 'trialing', now() + interval '14 days');

  return v_tenant_id;
end;
$$ language plpgsql security definer;
