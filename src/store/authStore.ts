import { create } from 'zustand';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import type { Profile, TenantUser, UserRole } from '@/types/database';

interface Membership extends TenantUser {
  tenant_name: string;
  tenant_slug: string;
}

interface AuthState {
  session: Session | null;
  profile: Profile | null;
  memberships: Membership[];
  activeTenantId: string | null;
  activeRole: UserRole | null;
  isLoading: boolean;
  initialize: () => Promise<void>;
  setActiveTenant: (tenantId: string) => void;
  signOut: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  session: null,
  profile: null,
  memberships: [],
  activeTenantId: null,
  activeRole: null,
  isLoading: true,

  initialize: async () => {
    set({ isLoading: true });
    const { data: { session } } = await supabase.auth.getSession();

    if (!session) {
      set({ session: null, profile: null, memberships: [], isLoading: false });
      return;
    }

    const [{ data: profile }, { data: memberships }] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', session.user.id).single(),
      supabase
        .from('tenant_users')
        .select('*, tenants(name, slug)')
        .eq('user_id', session.user.id)
        .eq('is_active', true),
    ]);

    const mapped: Membership[] = (memberships ?? []).map((m: any) => ({
      ...m,
      tenant_name: m.tenants?.name ?? '',
      tenant_slug: m.tenants?.slug ?? '',
    }));

    const savedTenantId = localStorage.getItem('billflow_active_tenant');
    const active = mapped.find((m) => m.tenant_id === savedTenantId) ?? mapped[0];

    set({
      session,
      profile: profile ?? null,
      memberships: mapped,
      activeTenantId: active?.tenant_id ?? null,
      activeRole: active?.role ?? null,
      isLoading: false,
    });

    supabase.auth.onAuthStateChange((_event, newSession) => {
      set({ session: newSession });
      if (!newSession) {
        set({ profile: null, memberships: [], activeTenantId: null, activeRole: null });
      }
    });
  },

  setActiveTenant: (tenantId: string) => {
    const membership = get().memberships.find((m) => m.tenant_id === tenantId);
    if (!membership) return;
    localStorage.setItem('billflow_active_tenant', tenantId);
    set({ activeTenantId: tenantId, activeRole: membership.role });
  },

  signOut: async () => {
    await supabase.auth.signOut();
    localStorage.removeItem('billflow_active_tenant');
    set({ session: null, profile: null, memberships: [], activeTenantId: null, activeRole: null });
  },
}));

// Role-permission helper used across the app to gate UI + actions.
const ROLE_RANK: Record<UserRole, number> = {
  staff: 0, cashier: 1, manager: 2, owner: 3, super_admin: 4,
};

export function hasMinRole(role: UserRole | null, min: UserRole): boolean {
  if (!role) return false;
  return ROLE_RANK[role] >= ROLE_RANK[min];
}
