import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { Skeleton } from "../ui/Skeleton";

/**
 * Route guard enforcing authentication and optional role-based authorization.
 * Note: Backend endpoints always verify JWT & roles independently.
 */
export default function ProtectedRoute({ children, allowedRoles = [] }) {
  const { isAuthenticated, loading, hasRole } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 p-6">
        <Skeleton className="h-24 w-full rounded-2xl" />
        <Skeleton className="h-48 w-full rounded-2xl" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles.length > 0 && !hasRole(...allowedRoles)) {
    return (
      <Navigate
        to="/unauthorized"
        state={{ requiredRoles: allowedRoles, attemptedPath: location.pathname }}
        replace
      />
    );
  }

  return children;
}
