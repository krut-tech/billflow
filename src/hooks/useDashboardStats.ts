import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/store/authStore';

export interface DashboardStats {
  todaySales: number;
  monthSales: number;
  monthExpenses: number;
  totalCustomers: number;
  totalProducts: number;
  lowStockCount: number;
  salesTrend: { date: string; total: number }[];
  bestSellers: { name: string; qty: number }[];
  recentInvoices: { id: string; invoice_number: string; grand_total: number; status: string; created_at: string }[];
}

const EMPTY: DashboardStats = {
  todaySales: 0, monthSales: 0, monthExpenses: 0,
  totalCustomers: 0, totalProducts: 0, lowStockCount: 0,
  salesTrend: [], bestSellers: [], recentInvoices: [],
};

export function useDashboardStats() {
  const tenantId = useAuthStore((s) => s.activeTenantId);
  const [stats, setStats] = useState<DashboardStats>(EMPTY);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!tenantId) return;
    let cancelled = false;

    async function load() {
      setLoading(true);
      const startOfToday = new Date(); startOfToday.setHours(0, 0, 0, 0);
      const startOfMonth = new Date(); startOfMonth.setDate(1); startOfMonth.setHours(0, 0, 0, 0);

      const [todayInv, monthInv, monthExp, customers, products, lowStock, recent] = await Promise.all([
        supabase.from('invoices').select('grand_total').eq('tenant_id', tenantId).gte('created_at', startOfToday.toISOString()),
        supabase.from('invoices').select('grand_total, created_at').eq('tenant_id', tenantId).gte('created_at', startOfMonth.toISOString()),
        supabase.from('expenses').select('amount').eq('tenant_id', tenantId).gte('expense_date', startOfMonth.toISOString().slice(0, 10)),
        supabase.from('customers').select('id', { count: 'exact', head: true }).eq('tenant_id', tenantId).is('deleted_at', null),
        supabase.from('products').select('id', { count: 'exact', head: true }).eq('tenant_id', tenantId).is('deleted_at', null),
        supabase.from('products').select('id', { count: 'exact', head: true }).eq('tenant_id', tenantId).filter('current_stock', 'lte', 'low_stock_threshold'),
        supabase.from('invoices').select('id, invoice_number, grand_total, status, created_at').eq('tenant_id', tenantId).order('created_at', { ascending: false }).limit(6),
      ]);

      if (cancelled) return;

      const trendMap = new Map<string, number>();
      (monthInv.data ?? []).forEach((inv) => {
        const day = inv.created_at.slice(0, 10);
        trendMap.set(day, (trendMap.get(day) ?? 0) + Number(inv.grand_total));
      });

      setStats({
        todaySales: (todayInv.data ?? []).reduce((sum, i) => sum + Number(i.grand_total), 0),
        monthSales: (monthInv.data ?? []).reduce((sum, i) => sum + Number(i.grand_total), 0),
        monthExpenses: (monthExp.data ?? []).reduce((sum, e) => sum + Number(e.amount), 0),
        totalCustomers: customers.count ?? 0,
        totalProducts: products.count ?? 0,
        lowStockCount: lowStock.count ?? 0,
        salesTrend: Array.from(trendMap, ([date, total]) => ({ date, total })).sort((a, b) => a.date.localeCompare(b.date)),
        bestSellers: [], // populated by a dedicated RPC once invoice volume exists
        recentInvoices: recent.data ?? [],
      });
      setLoading(false);
    }

    load();
    return () => { cancelled = true; };
  }, [tenantId]);

  return { stats, loading };
}
