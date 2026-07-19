import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Search, Package, ShoppingCart, Users, BarChart3 } from 'lucide-react';

const ACTIONS = [
  { label: 'New Sale', to: '/pos', icon: ShoppingCart, hint: 'Start a POS billing session' },
  { label: 'Add Product', to: '/products?new=1', icon: Package, hint: 'Create a new product' },
  { label: 'Add Customer', to: '/customers?new=1', icon: Users, hint: 'Create a new customer' },
  { label: 'View Reports', to: '/reports', icon: BarChart3, hint: 'Sales, inventory & tax reports' },
];

export default function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const filtered = ACTIONS.filter((a) => a.label.toLowerCase().includes(query.toLowerCase()));

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 pt-[15vh]"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -8 }}
            transition={{ duration: 0.15 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-border dark:border-border-dark bg-surface dark:bg-surface-dark shadow-elevated"
          >
            <div className="flex items-center gap-2 border-b border-border dark:border-border-dark px-4 py-3">
              <Search className="h-4 w-4 text-ink-400" />
              <input
                autoFocus value={query} onChange={(e) => setQuery(e.target.value)}
                placeholder="Type a command or search…"
                className="flex-1 bg-transparent text-sm outline-none placeholder:text-ink-400"
              />
            </div>
            <div className="max-h-80 overflow-y-auto p-2">
              {filtered.map((action) => (
                <button
                  key={action.label}
                  onClick={() => { navigate(action.to); onClose(); }}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-ink-50 dark:hover:bg-ink-800"
                >
                  <action.icon className="h-4 w-4 text-ink-400" />
                  <div>
                    <div className="text-sm font-medium text-ink-800 dark:text-ink-100">{action.label}</div>
                    <div className="text-xs text-ink-400">{action.hint}</div>
                  </div>
                </button>
              ))}
              {filtered.length === 0 && (
                <p className="px-3 py-6 text-center text-sm text-ink-400">No results</p>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
