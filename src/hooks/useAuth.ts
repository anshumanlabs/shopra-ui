import { useContext, useEffect } from "react";

import { AuthContextObject } from "../context/authContextObject";
import type { AuthContextType } from "../types/auth";

import { setAuthRefreshCallback, clearAuthRefreshCallback } from "../services/authRefresh";

export function useAuth(): AuthContextType {
  const context = useContext(AuthContextObject);

  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }

  useEffect(() => {
    setAuthRefreshCallback(context.maybeRefreshToken);
    return () => clearAuthRefreshCallback();
  }, [context.maybeRefreshToken]);

  return context;
}
