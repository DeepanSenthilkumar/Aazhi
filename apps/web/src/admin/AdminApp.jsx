import { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { getMe, getToken, logout, refreshSession } from '../lib/adminApi';
import AdminLogin from './AdminLogin';
import AdminLayout from './AdminLayout';
import AdminDashboard from './AdminDashboard';
import AdminCategories from './AdminCategories';
import AdminProducts from './AdminProducts';
import '../styles/admin.css';

/**
 * /admin/* — protected console. Session bootstrap: if the access token is
 * gone (reload, expiry) we try the httpOnly refresh cookie once before
 * falling back to the login screen.
 */
export default function AdminApp() {
  const [session, setSession] = useState({ loading: true, user: null });

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!getToken()) await refreshSession();
      if (!getToken()) {
        if (alive) setSession({ loading: false, user: null });
        return;
      }
      try {
        const me = await getMe();
        if (alive) setSession({ loading: false, user: me.user });
      } catch {
        if (alive) setSession({ loading: false, user: null });
      }
    })();
    const onLoggedOut = () => setSession({ loading: false, user: null });
    window.addEventListener('aazhi:logged-out', onLoggedOut);
    return () => {
      alive = false;
      window.removeEventListener('aazhi:logged-out', onLoggedOut);
    };
  }, []);

  const signOut = async () => {
    await logout();
    setSession({ loading: false, user: null });
  };

  if (session.loading) {
    return <div className="admin-boot">Starting console…</div>;
  }

  return (
    <Routes>
      <Route
        path="login"
        element={
          session.user
            ? <Navigate to="/admin" replace />
            : <AdminLogin onLogin={(user) => setSession({ loading: false, user })} />
        }
      />
      <Route
        element={
          session.user
            ? <AdminLayout user={session.user} onLogout={signOut} />
            : <Navigate to="/admin/login" replace />
        }
      >
        <Route index element={<AdminDashboard />} />
        <Route path="categories" element={<AdminCategories />} />
        <Route path="products" element={<AdminProducts />} />
      </Route>
      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  );
}
