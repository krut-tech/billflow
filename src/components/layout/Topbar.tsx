import { useEffect, useState } from 'react';
import { Search, Bell, ChevronDown } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import CommandPalette from '@/components/ui/CommandPalette';

export default function Topbar() {
  const [paletteOpen, setPaletteOpen] = useState(false);
  const memberships = useAuthStore((s) => s.memberships);
  const activeTenantId = useAuthStore((s) => s.activeTenantId);
  const setActiveTenant = useAuthStore((s) => s.setActiveTenant);
  const profile = useAuthStore((s) => s.profile);
  const signOut = useAuthStore((s) => s.signOut);

  const activeTenant = memberships.find((m) => m.tenant_id === activeTenantId);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setPaletteOpen(true);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <>
      <header className="flex h-16 items-center justify-between gap-4 border-b border-border dark:border-border-dark bg-surface/80 dark:bg-surface-dark/80 backdrop-blur px-6">
        <div className="flex items-center gap-3">
          {memberships.length > 1 ? (
            <select
              value={activeTenantId ?? ''}
              onChange={(e) => setActiveTenant(e.target.value)}
              className="rounded-lg border-none bg-transparent text-sm font-medium text-ink-700 dark:text-ink-200 focus:outline-none"
            >
              {memberships.map((m) => (
                <option key={m.tenant_id} value={m.tenant_id}>{m.tenant_name}</option>
              ))}
            </select>
          ) : (
            <span className="text-sm font-medium text-ink-700 dark:text-ink-200">{activeTenant?.tenant_name}</span>
          )}
        </div>

        <button
          onClick={() => setPaletteOpen(true)}
          className="flex w-72 items-center gap-2 rounded-xl border border-border dark:border-border-dark bg-ink-50 dark:bg-ink-800 px-3 py-2 text-sm text-ink-400 transition-colors hover:border-ink-300"
        >
          <Search className="h-4 w-4" />
          <span className="flex-1 text-left">Search or jump to…</span>
          <kbd className="rounded border border-border dark:border-border-dark px-1.5 py-0.5 text-[10px] font-medium">⌘K</kbd>
        </button>

        <div className="flex items-center gap-3">
          <button className="relative rounded-lg p-2 text-ink-500 hover:bg-ink-50 dark:hover:bg-ink-800">
            <Bell className="h-4.5 w-4.5" />
            <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-danger-500" />
          </button>
          <div className="group relative">
            <button className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-ink-50 dark:hover:bg-ink-800">
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-100 text-xs font-semibold text-brand-700">
                {profile?.full_name?.[0]?.toUpperCase() ?? 'U'}
              </div>
              <ChevronDown className="h-3.5 w-3.5 text-ink-400" />
            </button>
            <div className="invisible absolute right-0 top-full z-20 mt-1 w-44 rounded-xl border border-border dark:border-border-dark bg-surface dark:bg-surface-dark p-1 opacity-0 shadow-elevated transition-all group-hover:visible group-hover:opacity-100">
              <button onClick={signOut} className="w-full rounded-lg px-3 py-2 text-left text-sm text-ink-600 dark:text-ink-300 hover:bg-ink-50 dark:hover:bg-ink-800">
                Sign out
              </button>
            </div>
          </div>
        </div>
      </header>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </>
  );
}
