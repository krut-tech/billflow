// NOTE: This is a hand-authored starter type file so the app compiles today.
// Once the schema is pushed to Supabase, generate the real types with:
//   npx supabase gen types typescript --project-id <ref> > src/types/database.ts
// and delete everything below except the `Database` export shape.

export type UserRole = 'owner' | 'manager' | 'cashier' | 'staff' | 'super_admin';
export type SubscriptionPlanCode = 'free' | 'starter' | 'business' | 'enterprise';
export type InvoiceStatus = 'draft' | 'unpaid' | 'partially_paid' | 'paid' | 'void' | 'refunded';
export type PaymentMethod = 'cash' | 'card' | 'upi' | 'wallet' | 'bank_transfer' | 'credit';

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  business_type: string | null;
  logo_url: string | null;
  gstin: string | null;
  currency: string;
  timezone: string;
  language: string;
  invoice_prefix: string;
  invoice_counter: number;
  theme: { mode: 'light' | 'dark' };
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Profile {
  id: string;
  full_name: string | null;
  phone: string | null;
  avatar_url: string | null;
  is_super_admin: boolean;
}

export interface TenantUser {
  id: string;
  tenant_id: string;
  user_id: string;
  role: UserRole;
  is_active: boolean;
}

export interface Product {
  id: string;
  tenant_id: string;
  name: string;
  sku: string | null;
  barcode: string | null;
  category_id: string | null;
  brand_id: string | null;
  gst_rate: number;
  purchase_price: number;
  selling_price: number;
  mrp: number | null;
  current_stock: number;
  low_stock_threshold: number;
  track_inventory: boolean;
  images: string[];
  is_active: boolean;
}

export interface Customer {
  id: string;
  tenant_id: string;
  name: string;
  phone: string | null;
  email: string | null;
  outstanding_balance: number;
  reward_points: number;
}

export interface Invoice {
  id: string;
  tenant_id: string;
  invoice_number: string;
  customer_id: string | null;
  status: InvoiceStatus;
  subtotal: number;
  discount_total: number;
  tax_total: number;
  grand_total: number;
  paid_amount: number;
  due_amount: number;
  created_at: string;
}

export interface InvoiceItem {
  id: string;
  invoice_id: string;
  product_id: string;
  product_name_snapshot: string;
  quantity: number;
  unit_price: number;
  discount: number;
  tax_rate: number;
  tax_amount: number;
  line_total: number;
}

// Minimal Database generic shape so supabase-js typing compiles.
// Expand with `Row`/`Insert`/`Update` per table once generated for real.
export type Database = Record<string, unknown>;
