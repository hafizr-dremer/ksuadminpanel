import { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';

interface ProtectedRouteProps {
  children: ReactNode;
  requireAdmin?: boolean;
  requireStaff?: boolean;
  requireTeamMember?: boolean;
  requireProductAccess?: boolean;
}

export function ProtectedRoute({
  children,
  requireAdmin = false,
  requireStaff = false,
  requireTeamMember = false,
  requireProductAccess = false,
}: ProtectedRouteProps) {
  const { user, isAdmin, isManager, isStaff, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-accent border-t-transparent" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  const canAccessTeamPages = isAdmin || isManager || isStaff;
  const canManageProducts = isAdmin || isStaff;
  if (
    (requireAdmin && !isAdmin)
    || (requireStaff && !isAdmin && !isManager)
    || (requireTeamMember && !canAccessTeamPages)
    || (requireProductAccess && !canManageProducts)
  ) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-background">
        <h1 className="text-2xl font-semibold text-foreground">Access Denied</h1>
        <p className="mt-2 text-muted-foreground">You don't have permission to access this page.</p>
      </div>
    );
  }

  return <>{children}</>;
}
