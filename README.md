# BillFlow — Multi-Tenant SaaS Billing / POS / Inventory Platform

This is the **real, working foundation** of BillFlow — not a mockup. What's here is
production-grade and directly extendable: multi-tenant DB schema with RLS, auth +
onboarding flow, role-based routing, and a premium dashboard shell wired to live
Supabase queries (zero hardcoded data).

## Why this isn't the "whole platform" yet

The full spec (POS billing, inventory, purchases, returns, accounting, GST reports,
AI forecasting, subscriptions + Razorpay, super admin console, full test suite) is a
multi-month build — realistically 15,000-25,000 lines of application code across ~60
screens plus edge functions. Trying to generate all of it in one shot produces exactly
the kind of shallow, half-wired code the original spec explicitly said not to build.

Instead, this foundation is built the way you'd actually want it: correct data model
first, real auth/tenant isolation, then feature modules layered in one at a time,
each fully wired to Supabase — same pattern as CodeVault and the ERP work.

## What's actually built right now

- **`supabase/schema.sql`** — full multi-tenant schema: tenants, roles, products,
  variants, customers, suppliers, purchases, stock movements (with auto stock-sync
  trigger), invoices/POS, payments, returns, expenses, ledger, notifications,
  activity/audit logs, subscriptions & plans, super-admin tables. RLS enabled on
  every table with tenant-isolation policies + role-gated writes. Seed data for
  the 4 pricing plans. Run this directly in the Supabase SQL editor.
- **Auth** — signup (email verification), login, Google OAuth hook, onboarding
  flow that creates a tenant + owner membership atomically via `create_tenant_with_owner`.
- **Role-based routing** — `owner / manager / cashier / staff` gate both nav items
  and route access (`hasMinRole` helper), backed by DB-level RLS as the real
  enforcement layer (frontend gating is UX only, never trust it alone).
- **Dashboard** — today/month sales, customers, products, low-stock alert, sales
  trend chart, recent invoices — all live Supabase queries, animated counters,
  skeleton loading states, empty states. No fake numbers anywhere.
- **Design system** — Tailwind config with a distinct brand palette (indigo/violet,
  not generic SaaS blue), Framer Motion page transitions, Cmd+K command palette,
  animated sidebar active-state, shimmer skeletons.

## Setup

```bash
npm install
cp .env.example .env.local   # fill in your Supabase project URL + anon key
```

1. Create a Supabase project.
2. Paste `supabase/schema.sql` into the SQL editor and run it.
3. Enable Google OAuth provider in Supabase Auth settings if you want Google login.
4. `npx supabase gen types typescript --project-id <ref> > src/types/database.ts`
   to replace the starter types with real generated ones.
5. `npm run dev`.

Deploy: push to GitHub → import in Vercel → add the two env vars → deploy.
(Same workflow as your CodeVault/SportX projects.)

## Roadmap — build order for the remaining modules

Each phase is a self-contained, fully-wired vertical slice (UI + hooks + RLS-respecting
queries), same quality bar as what's here. Suggested order, each buildable in its own
focused session:

1. **Products & Inventory** — CRUD, categories/brands, barcode/QR generation (ZXing/qrcode),
   image upload to Supabase Storage, stock adjustments, low-stock view.
2. **POS Billing screen** — the core money-maker: barcode scan, cart, discounts, GST calc,
   split payments, invoice generation, print (react-to-print) + PDF (jsPDF) + WhatsApp/email share.
3. **Customers & Suppliers** — CRUD, ledger view, outstanding balances, purchase history.
4. **Purchases** — purchase orders, stock-in flow, supplier bills.
5. **Returns** — sales return, purchase return, refund/exchange flows.
6. **Expenses & Accounting** — cash book, bank book, ledger, P&L.
7. **Reports** — daily/weekly/monthly/yearly, PDF/Excel export.
8. **Notifications** — realtime low-stock/order/payment alerts via Supabase Realtime.
9. **Settings** — store profile, invoice template, tax, theme, backup.
10. **Subscriptions** — Razorpay integration, plan limits enforcement.
11. **Super Admin console** — tenant management, plan management, support tickets.
12. **AI features** — sales forecast, inventory prediction, insights (via an edge
    function calling the Claude/OpenAI API).
13. **Testing** — Vitest unit tests, Playwright E2E, a11y + performance passes.

Tell me which phase to build next and I'll build it the same way — real Supabase
wiring, no placeholders, matching this design system.
