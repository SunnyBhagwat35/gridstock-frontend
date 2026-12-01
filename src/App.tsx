import type { ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '@/auth/AuthContext';
import { can, homeFor, type Perm } from '@/auth/roles';
import { AppShell } from '@/components/layout/AppShell';
import { Forbidden } from '@/components/layout/PageHeader';
import { LoginPage } from '@/features/auth/LoginPage';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { MapPage } from '@/features/map/MapPage';
import { StockProvider } from '@/features/map/StockContext';
import { ShuttlePage } from '@/features/shuttle/ShuttlePage';
import { UsersPage } from '@/features/users/UsersPage';

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth();
  if (!ready) {
    return <div className="flex min-h-screen items-center justify-center text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" aria-label="Loading" /></div>;
  }
  return user ? <>{children}</> : <Navigate to="/login" replace />;
}

/** The page is hidden from navigation for other roles; a direct URL shows this instead (the API returns 403 too). */
function Guard({ perm, what, children }: { perm: Perm; what: string; children: ReactNode }) {
  const { user } = useAuth();
  return can(user, perm) ? <>{children}</> : <Forbidden what={what} />;
}

function Home() {
  const { user } = useAuth();
  return <Navigate to={user ? homeFor(user.role) : '/login'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RequireAuth><StockProvider><AppShell /></StockProvider></RequireAuth>}>
        <Route index element={<Home />} />
        <Route path="/map" element={<MapPage />} />
        <Route path="/shuttle" element={<ShuttlePage />} />
        <Route path="/dashboard" element={<Guard perm="dashboard" what="the dashboard"><DashboardPage /></Guard>} />
        <Route path="/users" element={<Guard perm="users" what="user management"><UsersPage /></Guard>} />
      </Route>
      <Route path="*" element={<Home />} />
    </Routes>
  );
}
