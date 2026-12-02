import { useCallback, useState, type ReactNode } from "react";

import { authService } from "../services/authService";
import { apiClient } from "../services/apiClient";

import { AuthContextObject as AuthContext } from "./authContextObject";

import {
  loadSession,
  saveSession,
  clearSession,
  isAccessTokenValid,
  isAccessTokenNearExpiry,
  isRefreshTokenValid,
} from "../utils/tokenStorage";

import { migrateLegacyTokens } from "../utils/migrateTokens";

import type { AuthUser, LoginRequest, RegisterRequest } from "../types/auth";

export function AuthProvider({ children }: { children: ReactNode }) {
  migrateLegacyTokens();
  const initialSession = loadSession();

  const [user, setUser] = useState<AuthUser | null>(initialSession.user);
  const [accessToken, setAccessToken] = useState<string | null>(initialSession.accessToken);
  const [refreshTokenValue, setRefreshTokenValue] = useState<string | null>(
    initialSession.refreshToken
  );
  const [accessTokenExpiry, setAccessTokenExpiry] = useState<number | null>(
    initialSession.accessTokenExpiry
  );
  const [refreshTokenExpiry, setRefreshTokenExpiry] = useState<number | null>(
    initialSession.refreshTokenExpiry
  );

  const [loading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshPromise, setRefreshPromise] = useState<Promise<boolean> | null>(null);

  const isAuthenticated = Boolean(accessToken && user && isAccessTokenValid(accessTokenExpiry));

  const clearSessionState = useCallback(() => {
    clearSession();
    setAccessToken(null);
    setRefreshTokenValue(null);
    setAccessTokenExpiry(null);
    setRefreshTokenExpiry(null);
    setUser(null);
    setRefreshPromise(null);
  }, []);

  const handleTokenRefresh = useCallback(async (): Promise<boolean> => {
    if (refreshPromise) {
      return refreshPromise;
    }

    const currentRefreshToken = refreshTokenValue;
    const currentRefreshTokenExpiry = refreshTokenExpiry;

    if (!currentRefreshToken || !isRefreshTokenValid(currentRefreshTokenExpiry)) {
      clearSessionState();
      return false;
    }

    setRefreshing(true);

    const promise = (async () => {
      try {
        const response = await authService.refresh(currentRefreshToken);

        const data = response as {
          accessToken: string;
          refreshToken: string;
          expiresIn: number;
          refreshTokenExpiresIn?: number;
        };

        if (!data.accessToken) {
          clearSessionState();
          return false;
        }

        saveSession(
          data.accessToken,
          data.refreshToken,
          user!,
          data.expiresIn,
          data.refreshTokenExpiresIn
        );

        setAccessToken(data.accessToken);
        setRefreshTokenValue(data.refreshToken);
        const now = Date.now();
        setAccessTokenExpiry(now + data.expiresIn * 1000);
        setRefreshTokenExpiry(now + (data.refreshTokenExpiresIn ?? data.expiresIn * 7) * 1000);

        return true;
      } catch {
        clearSessionState();
        return false;
      } finally {
        setRefreshing(false);
        setRefreshPromise(null);
      }
    })();

    setRefreshPromise(promise);
    return promise;
  }, [refreshTokenValue, refreshTokenExpiry, user, refreshPromise, clearSessionState]);

  const saveSessionState = useCallback(
    (
      newAccessToken: string,
      newRefreshToken: string | null,
      authenticatedUser: AuthUser,
      expiresIn: number,
      refreshTokenExpiresIn?: number
    ) => {
      saveSession(
        newAccessToken,
        newRefreshToken,
        authenticatedUser,
        expiresIn,
        refreshTokenExpiresIn
      );
      setAccessToken(newAccessToken);
      setRefreshTokenValue(newRefreshToken ?? null);
      const now = Date.now();
      setAccessTokenExpiry(now + expiresIn * 1000);
      setRefreshTokenExpiry(now + (refreshTokenExpiresIn ?? expiresIn * 7) * 1000);
      setUser(authenticatedUser);
    },
    []
  );

  const login = useCallback(
    async (request: LoginRequest) => {
      const response = await authService.login(request);

      if (!response.accessToken || !response.user) {
        throw new Error("Invalid login response from server.");
      }

      saveSessionState(
        response.accessToken,
        response.refreshToken ?? null,
        response.user,
        response.expiresIn,
        (response as { refreshTokenExpiresIn?: number }).refreshTokenExpiresIn
      );
    },
    [saveSessionState]
  );

  const signup = useCallback(
    async (request: RegisterRequest) => {
      const response = await authService.register(request);

      if (!response.accessToken || !response.user) {
        throw new Error(
          "Registration succeeded, but the server did not return an authentication token and user."
        );
      }

      saveSessionState(
        response.accessToken,
        response.refreshToken ?? null,
        response.user,
        response.expiresIn,
        (response as { refreshTokenExpiresIn?: number }).refreshTokenExpiresIn
      );
    },
    [saveSessionState]
  );

  const logout = useCallback(async () => {
    if (accessToken) {
      try {
        await apiClient.post("/auth/logout", {}, accessToken, true);
      } catch {
        // Ignore backend logout failures; local cleanup still happens.
      }
    }
    clearSessionState();
  }, [accessToken, clearSessionState]);

  const maybeRefreshToken = useCallback(async (): Promise<boolean> => {
    if (!accessToken || !isAccessTokenNearExpiry(accessTokenExpiry)) {
      return true;
    }
    return handleTokenRefresh();
  }, [accessToken, accessTokenExpiry, handleTokenRefresh]);

  return (
    <AuthContext.Provider
      value={{
        user,
        accessToken,
        refreshToken: refreshTokenValue,
        isAuthenticated,
        loading,
        refreshing,
        login,
        signup,
        logout,
        refreshAuthToken: handleTokenRefresh,
        maybeRefreshToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
