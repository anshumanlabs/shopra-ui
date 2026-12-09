const COOKIE_ACCESS_TOKEN = "shopora_access_token";
const COOKIE_REFRESH_TOKEN = "shopora_refresh_token";

function cookieOptions(httpOnly = true, secure = true, sameSite = "Strict", maxAge?: string): string {
  const parts = [`HttpOnly=${httpOnly}`, `SameSite=${sameSite}`];
  if (secure) {
    parts.push("Secure");
  }
  if (maxAge) {
    parts.push(`Max-Age=${maxAge}`);
  }
  parts.push("Path=/");
  return parts.join("; ");
}

export const cookieStorage = {
  setAccessToken(value: string, maxAgeSeconds: number): void {
    document.cookie = `${COOKIE_ACCESS_TOKEN}=${encodeURIComponent(value)}; ${cookieOptions(
      true,
      true,
      "Strict",
      String(maxAgeSeconds),
    )}`;
  },

  setRefreshToken(value: string, maxAgeSeconds: number): void {
    document.cookie = `${COOKIE_REFRESH_TOKEN}=${encodeURIComponent(value)}; ${cookieOptions(
      true,
      true,
      "Strict",
      String(maxAgeSeconds),
    )}`;
  },

  clearAccessToken(): void {
    document.cookie = `${COOKIE_ACCESS_TOKEN}=; Max-Age=0; Path=/`;
  },

  clearRefreshToken(): void {
    document.cookie = `${COOKIE_REFRESH_TOKEN}=; Max-Age=0; Path=/`;
  },

  getCookie(name: string): string | null {
    const match = document.cookie.match(
      new RegExp("(?:^|; )" + encodeURIComponent(name) + "=([^;]*)"),
    );
    return match ? decodeURIComponent(match[1]) : null;
  },

  clearAll(): void {
    this.clearAccessToken();
    this.clearRefreshToken();
  },
};
