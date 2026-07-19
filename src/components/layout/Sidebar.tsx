import { NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  LayoutGrid, Package, Users, Truck, ShoppingCart, Receipt,
  Wallet, BarChart3, Settings, Zap, Boxes,
} from 'lucide-react';
import { useAuthStore, hasMinRole } from '@/store/authStore';

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutGrid, minRole: 'staff' as const },
  { to: '/pos', label: 'Billing / POS', icon: ShoppingCart, minRole: 'cashier' as const },
  { to: '/products', label: 'Products', icon: Package, minRole: 'staff' as const },
  { to: '/inventory', label: 'Inventory', icon: Boxes, minRole: 'manager' as const },
  { to: '/customers', label: 'Customers', icon: Users, minRole: 'staff' as const },
  { to: '/suppliers', label: 'Suppliers', icon: Truck, minRole: 'manager' as const },
  { to: '/expenses', label: 'Expenses', icon: Receipt, minRole: 'manager' as const },
  { to: '/accounting', label: 'Accounting', icon: Wallet, minRole: 'manager' as const },
  { to: '/reports', label: 'Reports', icon: BarChart3, minRole: 'manager' as const },
  { to: '/settings', label: 'Settings', icon: Settings, minRole: 'owner' as const },
];

export default function Sidebar() {
  const activeRole = useAuthStore((s) => s.activeRole);

  return (
    <aside className="hidden lg:flex w-60 shrink-0 flex-col border-r border-border dark:border-border-dark bg-surface dark:bg-surface-dark">
      <div className="flex h-16 items-center gap-2 px-5">
        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-600">
          <Zap className="h-3.5 w-3.5 text-white" fill="white" />
        </div>
        <span className="font-display font-semibold text-ink-900 dark:text-white">BillFlow</span>
      </div>

      <nav className="flex-1 space-y-0.5 px-3 py-2">
        {NAV.filter((item) => hasMinRole(activeRole, item.minRole)).map((item) => (
          <NavLink key={item.to} to={item.to} end={item.to === '/'}>
            {({ isActive }) => (
              <div className="relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors">
                {isActive && (
                  <motion.div
                    layoutId="sidebar-active"
                    className="absolute inset-0 rounded-xl bg-brand-50 dark:bg-brand-900/30"
                    transition={{ type: 'spring', stiffness: 400, damping: 35 }}
                  />
                )}
                <item.icon className={`relative z-10 h-4 w-4 ${isActive ? 'text-brand-600' : 'text-ink-400'}`} />
                <span className={`relative z-10 font-medium ${isActive ? 'text-brand-700 dark:text-brand-300' : 'text-ink-600 dark:text-ink-300'}`}>
                  {item.label}
                </span>
              </div>
            )}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
