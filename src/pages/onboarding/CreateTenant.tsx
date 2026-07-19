import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/store/authStore';

const BUSINESS_TYPES = [
  'Grocery Store', 'Clothing Store', 'Mobile Shop', 'Electronics', 'Restaurant',
  'Cafe', 'Bakery', 'Hardware Store', 'Medical Store', 'Furniture Store',
  'Salon', 'Gym', 'Wholesaler', 'Distributor', 'Other',
];

function slugify(name: string) {
  return name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

export default function CreateTenant() {
  const navigate = useNavigate();
  const session = useAuthStore((s) => s.session);
  const initialize = useAuthStore((s) => s.initialize);
  const [name, setName] = useState('');
  const [businessType, setBusinessType] = useState(BUSINESS_TYPES[0]);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!session) return;
    setLoading(true);

    const { error } = await supabase.rpc('create_tenant_with_owner', {
      p_user_id: session.user.id,
      p_tenant_name: name,
      p_slug: `${slugify(name)}-${Math.random().toString(36).slice(2, 6)}`,
      p_business_type: businessType,
    });

    setLoading(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success('Workspace created!');
    await initialize();
    navigate('/');
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas dark:bg-canvas-dark px-4">
      <motion.div
        initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-md"
      >
        <div className="mb-6 text-center">
          <h1 className="text-xl font-semibold text-ink-900 dark:text-white">Set up your business</h1>
          <p className="mt-1 text-sm text-ink-500">This takes less than a minute</p>
        </div>

        <form onSubmit={handleSubmit} className="card space-y-4 p-6">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-700 dark:text-ink-200">Business name</label>
            <input required value={name} onChange={(e) => setName(e.target.value)} className="input" placeholder="e.g. Patel General Store" />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-700 dark:text-ink-200">Business type</label>
            <select value={businessType} onChange={(e) => setBusinessType(e.target.value)} className="input">
              {BUSINESS_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? 'Setting up…' : 'Create workspace'}
          </button>
        </form>
      </motion.div>
    </div>
  );
}
