import { useState, type ReactNode } from "react";

import { authService } from "../services/authService";
import { apiClient } from "../services/apiClient";

import {
  AuthContextObject as AuthContext,
  TOKEN_KEY,
  USER_KEY,
  REFRESH_TOKEN_KEY,
  SESSION_TOKEN_KEY,
  SESSION_USER_KEY,
  SESSION_REFRESH_TOKEN_KEY,
} from "./authContextObject";

import type { AuthUser, LoginRequest, RegisterRequest } from "../types/auth";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => {
    const savedUser = localStorage.getItem(USER_KEY) || sessionStorage.getItem(SESSION_USER_KEY);
    return savedUser ? (JSON.parse(savedUser) as AuthUser) : null;
  });

  const [accessToken, setAccessToken] = useState<string | null>(() => {
    return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(SESSION_TOKEN_KEY);
  });

  const [refreshTokenValue, setRefreshTokenValue] = useState<string | null>(() => {
    return (
      localStorage.getItem(REFRESH_TOKEN_KEY) || sessionStorage.getItem(SESSION_REFRESH_TOKEN_KEY)
    );
  });

  const [loading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const clearSession = () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);

    sessionStorage.removeItem(SESSION_TOKEN_KEY);
    sessionStorage.removeItem(SESSION_USER_KEY);
    sessionStorage.removeItem(SESSION_REFRESH_TOKEN_KEY);

    setAccessToken(null);
    setRefreshTokenValue(null);
    setUser(null);
  };

  const saveSession = (
    accessToken: string,
    refreshToken: string | null,
    authenticatedUser: AuthUser,
    rememberMe: boolean
  ) => {
    clearSession();

    const storage = rememberMe ? localStorage : sessionStorage;

    const tokenKey = rememberMe ? TOKEN_KEY : SESSION_TOKEN_KEY;
    const userKey = rememberMe ? USER_KEY : SESSION_USER_KEY;
    const refreshKey = rememberMe ? REFRESH_TOKEN_KEY : SESSION_REFRESH_TOKEN_KEY;

    storage.setItem(tokenKey, accessToken);
    storage.setItem(userKey, JSON.stringify(authenticatedUser));
    if (refreshToken) {
      storage.setItem(refreshKey, refreshToken);
    }

    setAccessToken(accessToken);
    setRefreshTokenValue(refreshToken ?? null);
    setUser(authenticatedUser);
  };

  const refreshAuthToken = async (): Promise<boolean> => {
    if (refreshing) {
      return false;
    }

    if (!refreshTokenValue) {
      return false;
    }

    setRefreshing(true);

    try {
      const response = await authService.refresh(refreshTokenValue);

      const data = response as {
        accessToken?: string;
        refreshToken?: string;
        expiresIn?: number;
      };

      if (data.accessToken) {
        saveSession(data.accessToken, data.refreshToken ?? null, null as unknown as AuthUser, true);
        return true;
      }

      return false;
    } catch {
      clearSession();
      return false;
    } finally {
      setRefreshing(false);
    }
  };

  const login = async (request: LoginRequest) => {
    const response = await authService.login(request);

    if (!response.accessToken || !response.user) {
      throw new Error("Invalid login response from server.");
    }

    saveSession(
      response.accessToken,
      response.refreshToken ?? null,
      response.user,
      request.rememberMe
    );
  };

  const signup = async (request: RegisterRequest) => {
    const response = await authService.register(request);

    if (!response.accessToken || !response.user) {
      throw new Error(
        "Registration succeeded, but the server did not return an authentication token and user."
      );
    }

    saveSession(response.accessToken, response.refreshToken ?? null, response.user, true);
  };

  const logout = async () => {
    if (accessToken) {
      try {
        await apiClient.post("/auth/logout", {}, accessToken, true);
      } catch {
        // Ignore backend logout failures; local cleanup still happens.
      }
    }

    clearSession();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        accessToken,
        refreshToken: refreshTokenValue,
        isAuthenticated: Boolean(accessToken && user),
        loading,
        refreshing: refreshing,
        login,
        signup,
        logout,
        refreshAuthToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
