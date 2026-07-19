import { Navigate } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';

interface Props {
  children: React.ReactNode;
  requireTenant?: boolean; // false for the onboarding screen itself
}

export default function ProtectedRoute({ children, requireTenant = true }: Props) {
  const session = useAuthStore((s) => s.session);
  const memberships = useAuthStore((s) => s.memberships);

  if (!session) return <Navigate to="/login" replace />;
  if (requireTenant && memberships.length === 0) return <Navigate to="/onboarding" replace />;

  return <>{children}</>;
}
