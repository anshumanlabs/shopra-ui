import type { AuthUser } from "../types/auth";

import {
  SESSION_TOKEN_KEY,
  SESSION_USER_KEY,
  SESSION_REFRESH_TOKEN_KEY,
  SESSION_TOKEN_EXPIRY_KEY,
  SESSION_REFRESH_TOKEN_EXPIRY_KEY,
  TOKEN_REFRESH_THRESHOLD_MS,
} from "../context/authContextObject";

import { cookieStorage } from "./cookieStorage";

interface StoredTokens {
  accessToken: string | null;
  refreshToken: string | null;
  user: AuthUser | null;
  accessTokenExpiry: number | null;
  refreshTokenExpiry: number | null;
}

function getStorage(): Storage {
  return sessionStorage;
}

function parseExpiry(value: string | null): number | null {
  if (!value) return null;
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : null;
}

export function loadSession(): StoredTokens {
  const storage = getStorage();
  return {
    accessToken: storage.getItem(SESSION_TOKEN_KEY),
    refreshToken: storage.getItem(SESSION_REFRESH_TOKEN_KEY),
    user: (() => {
      const userStr = storage.getItem(SESSION_USER_KEY);
      if (!userStr) return null;
      try {
        return JSON.parse(userStr) as AuthUser;
      } catch {
        return null;
      }
    })(),
    accessTokenExpiry: parseExpiry(storage.getItem(SESSION_TOKEN_EXPIRY_KEY)),
    refreshTokenExpiry: parseExpiry(storage.getItem(SESSION_REFRESH_TOKEN_EXPIRY_KEY)),
  };
}

export function saveSession(
  accessToken: string,
  refreshToken: string | null,
  user: AuthUser,
  expiresInSeconds: number,
  refreshTokenExpiresInSeconds?: number
): void {
  const storage = getStorage();
  const now = Date.now();
  const accessTokenExpiry = now + expiresInSeconds * 1000;

  storage.setItem(SESSION_TOKEN_KEY, accessToken);
  storage.setItem(SESSION_USER_KEY, JSON.stringify(user));
  storage.setItem(SESSION_TOKEN_EXPIRY_KEY, String(accessTokenExpiry));

  if (refreshToken) {
    const refreshTokenExpiry = now + (refreshTokenExpiresInSeconds ?? expiresInSeconds * 7) * 1000;
    storage.setItem(SESSION_REFRESH_TOKEN_KEY, refreshToken);
    storage.setItem(SESSION_REFRESH_TOKEN_EXPIRY_KEY, String(refreshTokenExpiry));
    cookieStorage.setRefreshToken(
      refreshToken,
      refreshTokenExpiresInSeconds ?? expiresInSeconds * 7
    );
  } else {
    storage.removeItem(SESSION_REFRESH_TOKEN_KEY);
    storage.removeItem(SESSION_REFRESH_TOKEN_EXPIRY_KEY);
    cookieStorage.clearAll();
  }
}

export function clearSession(): void {
  const storage = getStorage();
  storage.removeItem(SESSION_TOKEN_KEY);
  storage.removeItem(SESSION_USER_KEY);
  storage.removeItem(SESSION_REFRESH_TOKEN_KEY);
  storage.removeItem(SESSION_TOKEN_EXPIRY_KEY);
  storage.removeItem(SESSION_REFRESH_TOKEN_EXPIRY_KEY);
  cookieStorage.clearAll();
}

export function isAccessTokenValid(accessTokenExpiry: number | null): boolean {
  if (!accessTokenExpiry) return false;
  return Date.now() < accessTokenExpiry;
}

export function isAccessTokenNearExpiry(accessTokenExpiry: number | null): boolean {
  if (!accessTokenExpiry) return true;
  return Date.now() + TOKEN_REFRESH_THRESHOLD_MS >= accessTokenExpiry;
}

export function isRefreshTokenValid(refreshTokenExpiry: number | null): boolean {
  if (!refreshTokenExpiry) return false;
  return Date.now() < refreshTokenExpiry;
}

export function getAccessToken(): string | null {
  return getStorage().getItem(SESSION_TOKEN_KEY);
}

export function getAccessTokenExpiry(): number | null {
  return parseExpiry(getStorage().getItem(SESSION_TOKEN_EXPIRY_KEY));
}

export function getRefreshTokenExpiry(): number | null {
  return parseExpiry(getStorage().getItem(SESSION_REFRESH_TOKEN_EXPIRY_KEY));
}

export function getRefreshToken(): string | null {
  return getStorage().getItem(SESSION_REFRESH_TOKEN_KEY);
}

export function getUser(): AuthUser | null {
  const userStr = getStorage().getItem(SESSION_USER_KEY);
  if (!userStr) return null;
  try {
    return JSON.parse(userStr) as AuthUser;
  } catch {
    return null;
  }
}
