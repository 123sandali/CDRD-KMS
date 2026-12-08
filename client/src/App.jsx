import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { useAuth } from './context/useAuth.js';
import ProtectedRoute from './components/ProtectedRoute';
import AppLayout from './components/layout/AppLayout';
import Login from './pages/Login';
const Dashboard = lazy(() => import('./pages/Dashboard'));
import ChangePassword from './pages/ChangePassword';
const Help = lazy(() => import('./pages/Help'));
const Profile = lazy(() => import('./pages/Profile'));
import Unauthorized from './pages/Unauthorized';
// Load screen code only when its route is opened.
const PublicationForm = lazy(() => import('./features/publications/PublicationForm.jsx'));
const MyPublications = lazy(() => import('./features/publications/MyPublications'));
const SubmissionHistory = lazy(() => import('./features/publications/SubmissionHistory'));
const AssessmentQueue = lazy(() => import('./features/assessments/AssessmentQueue'));
const AssessmentReview = lazy(() => import('./features/assessments/AssessmentReview'));
const ReleasePublications = lazy(() => import('./features/publications/ReleasePublications'));
const KnowledgeLibrary = lazy(() => import('./features/publications/KnowledgeLibrary'));
const PublicationDetails = lazy(() => import('./features/publications/PublicationDetails'));
const PublicationReader = lazy(() => import('./features/publications/PublicationReader'));
const UserManagement = lazy(() => import('./features/admin/UserManagement'));
const CreateUser = lazy(() => import('./features/admin/CreateUser'));
const EditUser = lazy(() => import('./features/admin/EditUser'));
const OrganizationManagement = lazy(() => import('./features/admin/OrganizationManagement'));
const ActivityHistory = lazy(() => import('./features/admin/ActivityHistory'));
const PublicationAccess = lazy(() => import('./features/admin/PublicationAccess'));
const PublicationDataVisibility = lazy(() => import('./features/admin/PublicationDataVisibility'));
const PortalSettings = lazy(() => import('./features/admin/PortalSettings'));
const RolePermissions = lazy(() => import('./features/admin/RolePermissions'));

// A failed screen download should offer recovery instead of leaving a blank page.
class PageBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) return (
      <main className="p-8">
        <p role="alert">Unable to open this page. Check your connection and reload.</p>
        <button type="button" className="cdrd-button mt-4" onClick={() => window.location.reload()}>
          Reload page
        </button>
      </main>
    );
    return this.props.children;
  }
}

// Users with temporary passwords need this route before they can enter the portal.
function PasswordRoute() {
  const { user, loading } = useAuth();

  if (loading) return <p className="p-8">Loading...</p>;
  if (!user) return <Navigate to="/login" replace />;

  return <ChangePassword />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <PageBoundary>
        <Suspense fallback={<p role="status" className="p-8">Loading page...</p>}>
        <Routes>
          {/* Sign-in, password change, and access denied. */}
          <Route path="/login" element={<Login />} />
          <Route path="/change-password" element={<PasswordRoute />} />
          <Route path="/unauthorized" element={<Unauthorized />} />

          {/* Both library reader URLs open a full-page preview outside the sidebar layout. */}
          <Route element={<ProtectedRoute permission="publication:read" />}>
            <Route path="/reader/:id/:fileId" element={<PublicationReader />} />
            <Route path="/library/:id/preview/:fileId" element={<PublicationReader />} />
          </Route>

          {/* Signed-in pages with the shared sidebar. */}
          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              {/* Authors use the same form for new and existing drafts. */}
              <Route element={<ProtectedRoute permission="publication:create" />}>
                <Route path="/publications/new" element={<PublicationForm />} />
              </Route>
              <Route element={<ProtectedRoute permission="publication:update" />}>
                <Route path="/publications/:id/edit" element={<PublicationForm />} />
              </Route>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/help" element={<Help />} />
              <Route path="/profile" element={<Profile />} />
              {/* Knowledge Library search and published details. */}
              <Route element={<ProtectedRoute permission="publication:read" />}>
                <Route path="/library" element={<KnowledgeLibrary />} />
                <Route path="/library/:id" element={<PublicationDetails />} />
              </Route>
              {/* Author dashboard and submission timeline. */}
              <Route element={<ProtectedRoute permission="publication:create" />}>
                <Route path="/my-publications" element={<MyPublications />} />
                <Route path="/publications/:id/history" element={<SubmissionHistory />}/>
              </Route>
            </Route>
          </Route>

          {/* Assessment previews use the same reader and link back to the review. */}
          <Route element={<ProtectedRoute permission="publication:assess" />}>
            <Route path="/assessments/:id/preview/:fileId" element={<PublicationReader assessment />} />
            <Route element={<AppLayout />}>
              {/* Assessment queue and submission review. */}
              <Route path="/assessments" element={<AssessmentQueue />} />

              <Route
                path="/assessments/:id"
                element={<AssessmentReview />}
              />
            </Route>
          </Route>

          {/* User accounts and designation changes. */}
          <Route element={<ProtectedRoute permission="admin:users" />}>
            <Route element={<AppLayout />}>
              <Route path="/admin" element={<UserManagement />} />
              <Route path="/admin/users/new" element={<CreateUser />} />
              <Route path="/admin/users/:id/edit" element={<EditUser />} />
            </Route>
          </Route>
          {/* Wing and category management. */}
          <Route element={<ProtectedRoute permission="admin:organization" />}>
            <Route element={<AppLayout />}>
              <Route path="/admin/organization" element={<OrganizationManagement />} />
            </Route>
          </Route>
          {/* Manual release of approved publications. */}
          <Route element={<ProtectedRoute permission="publication:publish" />}>
            <Route element={<AppLayout />}>
              <Route path="/releases" element={<ReleasePublications />} />
            </Route>
          </Route>
          {/* Administrative activity history. */}
          <Route element={<ProtectedRoute permission="audit:view" />}>
            <Route element={<AppLayout />}>
              <Route path="/admin/activity" element={<ActivityHistory />} />
            </Route>
          </Route>
          {/* Publication visibility and download rules. */}
          <Route element={<ProtectedRoute permission="admin:access" />}>
            <Route element={<AppLayout />}>
              <Route path="/admin/publication-access" element={<PublicationAccess />} />
              {/* Supporting-item audiences are managed separately from the main paper. */}
              <Route path="/admin/publication-data-visibility" element={<PublicationDataVisibility />} />
            </Route>
          </Route>
          {/* Portal settings, including release authorization. */}
          <Route element={<ProtectedRoute permission="admin:settings" />}>
            <Route element={<AppLayout />}>
              <Route path="/admin/settings" element={<PortalSettings />} />
            </Route>
          </Route>
          {/* Permissions assigned to each role. */}
          <Route element={<ProtectedRoute permission="admin:roles" />}>
            <Route element={<AppLayout />}>
              <Route path="/admin/roles" element={<RolePermissions />} />
            </Route>
          </Route>
          {/* Send unknown URLs through the dashboard sign-in check. */}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
        </Suspense>
        </PageBoundary>
      </AuthProvider>
    </BrowserRouter>
  );
}
import { Component, lazy, Suspense } from 'react';
