import {
  SESSION_TOKEN_KEY,
  SESSION_USER_KEY,
  SESSION_REFRESH_TOKEN_KEY,
  SESSION_TOKEN_EXPIRY_KEY,
  SESSION_REFRESH_TOKEN_EXPIRY_KEY,
} from "../context/authContextObject";

export function migrateLegacyTokens(): boolean {
  const legacyTokenKey = "shopora_access_token";
  const legacyUserKey = "shopora_user";
  const legacyRefreshTokenKey = "shopora_refresh_token";

  const legacyAccessToken = localStorage.getItem(legacyTokenKey);
  const legacyUser = localStorage.getItem(legacyUserKey);
  const legacyRefreshToken = localStorage.getItem(legacyRefreshTokenKey);

  if (!legacyAccessToken && !legacyUser && !legacyRefreshToken) {
    return false;
  }

  const storage = sessionStorage;

  if (legacyAccessToken) {
    storage.setItem(SESSION_TOKEN_KEY, legacyAccessToken);
  }
  if (legacyUser) {
    storage.setItem(SESSION_USER_KEY, legacyUser);
  }
  if (legacyRefreshToken) {
    storage.setItem(SESSION_REFRESH_TOKEN_KEY, legacyRefreshToken);
  }

  const now = Date.now();
  const defaultAccessTokenExpiry = now + 5 * 60 * 1000;
  const defaultRefreshTokenExpiry = now + 24 * 60 * 60 * 1000;

  if (!sessionStorage.getItem(SESSION_TOKEN_EXPIRY_KEY)) {
    storage.setItem(SESSION_TOKEN_EXPIRY_KEY, String(defaultAccessTokenExpiry));
  }
  if (!sessionStorage.getItem(SESSION_REFRESH_TOKEN_EXPIRY_KEY)) {
    storage.setItem(SESSION_REFRESH_TOKEN_EXPIRY_KEY, String(defaultRefreshTokenExpiry));
  }

  localStorage.removeItem(legacyTokenKey);
  localStorage.removeItem(legacyUserKey);
  localStorage.removeItem(legacyRefreshTokenKey);

  return true;
}
