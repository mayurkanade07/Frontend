import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import FeatureFlagsPage from './pages/FeatureFlagsPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import VisitorFormPage from './pages/VisitorFormPage.jsx';
import VisitorListPage from './pages/VisitorListPage.jsx';

const ADMIN = ['Admin'];

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/visitors" replace />} />
        <Route path="/visitors" element={<VisitorListPage />} />
        <Route
          path="/visitors/new"
          element={
            <ProtectedRoute roles={ADMIN}>
              <VisitorFormPage mode="create" />
            </ProtectedRoute>
          }
        />
        <Route
          path="/visitors/:id/edit"
          element={
            <ProtectedRoute roles={ADMIN}>
              <VisitorFormPage mode="edit" />
            </ProtectedRoute>
          }
        />
        <Route path="/visitors/:id" element={<VisitorFormPage mode="view" />} />
        <Route
          path="/admin/feature-flags"
          element={
            <ProtectedRoute roles={ADMIN}>
              <FeatureFlagsPage />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
