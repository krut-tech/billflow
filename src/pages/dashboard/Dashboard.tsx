import { motion } from 'framer-motion';
import { AreaChart, Area, ResponsiveContainer, XAxis, Tooltip } from 'recharts';
import { IndianRupee, Users, Package, AlertTriangle } from 'lucide-react';
import { useDashboardStats } from '@/hooks/useDashboardStats';
import { useAuthStore } from '@/store/authStore';
import AnimatedCounter from '@/components/ui/AnimatedCounter';

function StatCard({ icon: Icon, label, value, prefix = '', tone = 'brand', delay = 0 }: {
  icon: any; label: string; value: number; prefix?: string; tone?: 'brand' | 'success' | 'warning'; delay?: number;
}) {
  const toneClasses = {
    brand: 'bg-brand-50 text-brand-600 dark:bg-brand-900/30',
    success: 'bg-success-50 text-success-500',
    warning: 'bg-warning-50 text-warning-500',
  }[tone];

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay }}
      className="card p-5"
    >
      <div className="flex items-center justify-between">
        <span className="text-sm text-ink-500">{label}</span>
        <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${toneClasses}`}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <div className="mt-3 text-2xl font-semibold text-ink-900 dark:text-white">
        {prefix}<AnimatedCounter value={value} />
      </div>
    </motion.div>
  );
}

export default function Dashboard() {
  const { stats, loading } = useDashboardStats();
  const profile = useAuthStore((s) => s.profile);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-ink-900 dark:text-white">
          Welcome back{profile?.full_name ? `, ${profile.full_name.split(' ')[0]}` : ''}
        </h1>
        <p className="text-sm text-ink-500">Here's what's happening with your business today.</p>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => <div key={i} className="skeleton h-24 rounded-2xl" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard icon={IndianRupee} label="Today's Sales" value={stats.todaySales} prefix="₹" tone="brand" delay={0} />
          <StatCard icon={IndianRupee} label="This Month" value={stats.monthSales} prefix="₹" tone="success" delay={0.05} />
          <StatCard icon={Users} label="Customers" value={stats.totalCustomers} tone="brand" delay={0.1} />
          <StatCard icon={Package} label="Products" value={stats.totalProducts} tone="brand" delay={0.15} />
        </div>
      )}

      {stats.lowStockCount > 0 && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          className="flex items-center gap-3 rounded-2xl border border-warning-500/20 bg-warning-50 px-4 py-3"
        >
          <AlertTriangle className="h-4 w-4 text-warning-500" />
          <span className="text-sm text-warning-700">
            {stats.lowStockCount} product{stats.lowStockCount > 1 ? 's are' : ' is'} running low on stock.
          </span>
        </motion.div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <h2 className="mb-4 text-sm font-semibold text-ink-700 dark:text-ink-200">Sales this month</h2>
          {stats.salesTrend.length === 0 ? (
            <div className="flex h-56 flex-col items-center justify-center text-center">
              <p className="text-sm text-ink-400">No sales recorded yet.</p>
              <p className="text-xs text-ink-400">Start billing to see your trend here.</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={224}>
              <AreaChart data={stats.salesTrend}>
                <defs>
                  <linearGradient id="salesGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6247FF" stopOpacity={0.25} />
                    <stop offset="100%" stopColor="#6247FF" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="date" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(v: number) => [`₹${v.toLocaleString('en-IN')}`, 'Sales']} />
                <Area type="monotone" dataKey="total" stroke="#6247FF" strokeWidth={2} fill="url(#salesGradient)" />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="card p-5">
          <h2 className="mb-4 text-sm font-semibold text-ink-700 dark:text-ink-200">Recent bills</h2>
          {stats.recentInvoices.length === 0 ? (
            <p className="py-8 text-center text-sm text-ink-400">No invoices yet.</p>
          ) : (
            <div className="space-y-3">
              {stats.recentInvoices.map((inv) => (
                <div key={inv.id} className="flex items-center justify-between text-sm">
                  <div>
                    <div className="font-medium text-ink-800 dark:text-ink-100">{inv.invoice_number}</div>
                    <div className="text-xs text-ink-400 capitalize">{inv.status}</div>
                  </div>
                  <div className="font-semibold text-ink-900 dark:text-white">₹{Number(inv.grand_total).toLocaleString('en-IN')}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
