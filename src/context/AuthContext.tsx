import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { authService } from "../services/authService";
import { apiClient } from "../services/apiClient";
import { setAuthRefreshCallback, clearAuthRefreshCallback } from "../services/authRefresh";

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
  const refreshPromiseRef = useRef<Promise<boolean> | null>(null);

  const isAuthenticated = Boolean(accessToken && user && isAccessTokenValid(accessTokenExpiry));

  const clearSessionState = useCallback(() => {
    clearSession();
    setAccessToken(null);
    setRefreshTokenValue(null);
    setAccessTokenExpiry(null);
    setRefreshTokenExpiry(null);
    setUser(null);
    refreshPromiseRef.current = null;
  }, []);

  const handleTokenRefresh = useCallback(async (): Promise<boolean> => {
    if (refreshPromiseRef.current) {
      return refreshPromiseRef.current;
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
      } catch (err) {
        // Network failures (e.g. offline, DNS) must not destroy a valid session:
        // the refresh token may still be good once connectivity returns.
        // Only auth failures (invalid / revoked / expired refresh token) clear the session.
        const isNetworkError = err instanceof TypeError;
        if (!isNetworkError) {
          clearSessionState();
        }
        return false;
      } finally {
        setRefreshing(false);
        refreshPromiseRef.current = null;
      }
    })();

    refreshPromiseRef.current = promise;
    return promise;
  }, [refreshTokenValue, refreshTokenExpiry, user, clearSessionState]);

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

  // Synchronously register the auth-refresh callback so apiClient always
  // gets the latest maybeRefreshToken without waiting for useEffect.
  const prevMaybeRefreshTokenRef = useRef(maybeRefreshToken);

  // Synchronously register the auth-refresh callback so apiClient always
  // gets the latest maybeRefreshToken without waiting for useEffect.
  useLayoutEffect(() => {
    if (prevMaybeRefreshTokenRef.current !== maybeRefreshToken) {
      setAuthRefreshCallback(maybeRefreshToken);
      prevMaybeRefreshTokenRef.current = maybeRefreshToken;
    }
  }, [maybeRefreshToken]);

  // On mount, silently refresh when the access token is missing or expired but a
  // valid refresh token exists, so the user is not bounced to login on page load.
  useEffect(() => {
    let mounted = true;
    const attemptSilentRefresh = async () => {
      if (!mounted) return;
      const hasRefresh = Boolean(refreshTokenValue && isRefreshTokenValid(refreshTokenExpiry));
      const accessValid = Boolean(accessToken && isAccessTokenValid(accessTokenExpiry));
      if (!accessValid && hasRefresh) {
        await maybeRefreshToken();
      }
    };
    attemptSilentRefresh();
    return () => {
      mounted = false;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Cleanup callback on unmount
  useEffect(() => {
    return () => clearAuthRefreshCallback();
  }, []);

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
