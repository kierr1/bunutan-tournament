import { Route, Routes } from 'react-router-dom';
import Layout, { SetupNotice } from './components/Layout';
import { isConfigured } from './supabaseClient';
import { useAuth } from './hooks/useAuth';
import PublicPage from './pages/PublicPage';
import DrawPage from './pages/DrawPage';
import AdminLogin from './pages/AdminLogin';
import AdminDashboard from './pages/AdminDashboard';

function ConfiguredApp() {
  // Auth state is only needed for the admin routes; public pages never require a session.
  const auth = useAuth();
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<PublicPage />} />
        <Route path="/draw" element={<DrawPage />} />
        <Route path="/admin/login" element={<AdminLogin auth={auth} />} />
        <Route path="/admin" element={<AdminDashboard auth={auth} />} />
        <Route path="*" element={<PublicPage />} />
      </Routes>
    </Layout>
  );
}

export default function App() {
  return isConfigured ? <ConfiguredApp /> : <SetupNotice />;
}
