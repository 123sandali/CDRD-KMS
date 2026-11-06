import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { useAuth } from './context/useAuth.js';
import ProtectedRoute from './components/ProtectedRoute';
import AppLayout from './components/layout/AppLayout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import ChangePassword from './pages/ChangePassword';
import Unauthorized from './pages/Unauthorized';
import PublicationForm from './features/publications/PublicationForm.jsx';
import MyPublications from './features/publications/MyPublications';
import SubmissionHistory from './features/publications/SubmissionHistory';

function PasswordRoute() {
  const { user, loading } = useAuth();

  if (loading) return <p className="p-8">Loading...</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (!user.mustChangePassword) return <Navigate to="/dashboard" replace />;

  return <ChangePassword />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/change-password" element={<PasswordRoute />} />
          <Route path="/unauthorized" element={<Unauthorized />} />

          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/publications/new" element={<PublicationForm />} />
              <Route path="/publications/:id/edit" element={<PublicationForm />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/library" element={<h2>Knowledge Library — Coming Soon</h2>} />
              <Route path="/my-publications" element={<MyPublications />} />
              <Route path="/publications/:id/history" element={<SubmissionHistory />}/>
            </Route>
          </Route>

          <Route element={<ProtectedRoute permission="publication:assess" />}>
            <Route element={<AppLayout />}>
              <Route path="/assessments" element={<h2>Assessment Queue — Coming Soon</h2>} />
            </Route>
          </Route>

          <Route element={<ProtectedRoute permission="admin:users" />}>
            <Route element={<AppLayout />}>
              <Route path="/admin" element={<h2>Administration — Coming Soon</h2>} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
