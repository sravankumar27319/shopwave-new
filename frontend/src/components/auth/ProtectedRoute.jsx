import { Navigate, useLocation, Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

export default function ProtectedRoute({ children, requiredRole }) {
  const { user, isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-24 text-center">
        <div className="skeleton h-8 w-48 mx-auto mb-4 rounded-sm" />
        <div className="skeleton h-4 w-64 mx-auto rounded-sm" />
      </div>
    );
  }

  if (!isAuthenticated) {
    // Preserve requested location to redirect back after successful sign-in
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (requiredRole && user?.role !== requiredRole) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-24 text-center">
        <h1 className="font-display text-3xl text-stone-900 mb-2">Access Denied</h1>
        <p className="text-sm text-stone-500 mb-6">
          Administrator permissions are required to view this page.
        </p>
        <Link
          to="/"
          className="inline-block bg-stone-900 text-white px-6 py-2.5 text-xs font-semibold tracking-wider uppercase hover:bg-amber-700 transition-colors"
        >
          Return to Store
        </Link>
      </div>
    );
  }

  return children;
}
