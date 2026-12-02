import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContexts";
import { ThemeProvider } from "./context/ThemeContext";
import { ToastProvider } from "./context/ToastProvider";
import LoginPage from "./pages/LoginPage";
import DashboardLayout from "./pages/DashboardLayout";
import LoadingSkeleton from "./components/common/LoadingSkeleton";
import ChangePasswordPage from "./pages/ChangePasswordPage";

function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingSkeleton />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.requires_password_change) {
    return <Navigate to="/change-password" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

function LegacyRoleRedirect({ prefix }) {
  const location = useLocation();
  const suffix = location.pathname.slice(prefix.length).replace(/^\/+/, "");
  const target =
    !suffix || suffix === "dashboard"
      ? "/dashboard"
      : `/dashboard/${suffix}`;
  return <Navigate to={`${target}${location.search}`} state={location.state} replace />;
}

function AppRoutes() {
  const { user } = useAuth();

  return (
    <Routes>
      <Route
        path="/login"
        element={user ? <Navigate to="/dashboard" replace /> : <LoginPage />}
      />

      <Route
        path="/change-password"
        element={
          !user ? (
            <Navigate to="/login" replace />
          ) : !user.requires_password_change ? (
            <Navigate to="/dashboard" replace />
          ) : (
            <ChangePasswordPage />
          )
        }
      />

      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Navigate to="/dashboard" replace />
          </ProtectedRoute>
        }
      />

      <Route
        path="/dashboard/*"
        element={
          <ProtectedRoute allowedRoles={["admin", "medis", "pelatih"]}>
            <DashboardLayout />
          </ProtectedRoute>
        }
      />

      {/* Backward-compatible redirects from legacy role-prefixed URLs */}
      <Route path="/admin/*" element={<LegacyRoleRedirect prefix="/admin" />} />
      <Route path="/medis/*" element={<LegacyRoleRedirect prefix="/medis" />} />
      <Route path="/coach/*" element={<LegacyRoleRedirect prefix="/coach" />} />

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // Data is fresh for 5 minutes
      cacheTime: 30 * 60 * 1000, // Keep in cache for 30 minutes
      refetchOnWindowFocus: false, // Don't refetch on window focus to avoid spamming
      retry: 1, // Only retry once on failure
    },
  },
});

import TopProgressBar from "./components/common/TopProgressBar";
import PageTitleUpdater from "./components/common/PageTitleUpdater";

import { SidebarProvider } from "./context/SidebarContext";

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ThemeProvider>
          <TopProgressBar />
          <ToastProvider>
            <BrowserRouter>
              <SidebarProvider>
                <PageTitleUpdater />
                <AppRoutes />
              </SidebarProvider>
            </BrowserRouter>
          </ToastProvider>
        </ThemeProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
