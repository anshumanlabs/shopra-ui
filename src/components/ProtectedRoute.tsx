import { useEffect, useRef } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import Loader from "./Loader";

function ProtectedRoute() {
  const { isAuthenticated, loading, refreshing, maybeRefreshToken } = useAuth();
  const refreshAttempted = useRef(false);

  // Attempt a silent refresh exactly once before denying access, so an expired
  // access token with a valid refresh token does not force a login redirect.
  useEffect(() => {
    if (isAuthenticated || refreshAttempted.current) {
      return;
    }
    refreshAttempted.current = true;
    maybeRefreshToken().catch(() => {
      // Swallow; the render below handles the unauthenticated state.
    });
  }, [isAuthenticated, maybeRefreshToken]);

  if (loading || refreshing) {
    return <Loader />;
  }

  if (isAuthenticated) {
    return <Outlet />;
  }

  return <Navigate to="/login" replace />;
}

export default ProtectedRoute;
