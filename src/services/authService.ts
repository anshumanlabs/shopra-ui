import type { AuthResponse, AuthUser, LoginRequest, RegisterRequest } from "../types/auth";

import { env } from "../config/env";
import {
  getRefreshToken,
  getRefreshTokenExpiry,
  getUser,
  isRefreshTokenValid,
} from "../utils/tokenStorage";

const API_BASE_URL = env.authApiUrl;

const USERS_KEY = "shopora_local_users";

function getAuthEndpoint(endpoint: string): string {
  const url = new URL(`${API_BASE_URL}${endpoint}`, window.location.origin);
  const isLocalDevelopment = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);

  if (url.protocol !== "https:" && !isLocalDevelopment) {
    throw new Error("Authentication requests require HTTPS outside local development.");
  }

  return url.toString();
}

async function encryptPassword(password: string): Promise<string> {
  const response = await fetch(getAuthEndpoint("/auth/public-key"), {
    headers: { Accept: "application/json" },
    cache: "no-store",
  });
  const data: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(`Unable to retrieve password encryption key (status ${response.status}).`);
  }

  if (
    typeof data !== "object" ||
    data === null ||
    !("publicKey" in data) ||
    typeof data.publicKey !== "string"
  ) {
    throw new Error("The server returned an invalid password encryption key.");
  }

  const keyBytes = Uint8Array.from(atob(data.publicKey), (character) => character.charCodeAt(0));
  const publicKey = await crypto.subtle.importKey(
    "spki",
    keyBytes,
    { name: "RSA-OAEP", hash: "SHA-256" },
    false,
    ["encrypt"]
  );
  const encrypted = await crypto.subtle.encrypt(
    { name: "RSA-OAEP" },
    publicKey,
    new TextEncoder().encode(password)
  );

  return btoa(Array.from(new Uint8Array(encrypted), (byte) => String.fromCharCode(byte)).join(""));
}

interface LocalUser {
  id: string;
  name: string;
  email: string;
  role: "CUSTOMER" | "ADMIN";
  passwordHash: string;
  passwordSalt: string;
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const encoder = new TextEncoder();

  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, [
    "deriveBits",
  ]);

  const hash = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: Uint8Array.from(atob(salt), (c) => c.charCodeAt(0)),
      iterations: 120000,
      hash: "SHA-256",
    },
    key,
    256
  );

  return btoa(
    Array.from(new Uint8Array(hash))
      .map((byte) => String.fromCharCode(byte))
      .join("")
  );
}

function generateSalt(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(
    Array.from(bytes)
      .map((byte) => String.fromCharCode(byte))
      .join("")
  );
}

function getLocalUsers(): LocalUser[] {
  try {
    return JSON.parse(localStorage.getItem(USERS_KEY) || "[]") as LocalUser[];
  } catch {
    return [];
  }
}

function saveLocalUsers(users: LocalUser[]): void {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

function createAuthResponse(
  user: LocalUser,
  expiresInSeconds: number,
  refreshTokenExpiresInSeconds?: number
): AuthResponse {
  const authUser: AuthUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };

  const refreshToken = `local-refresh-${crypto.randomUUID()}`;

  return {
    accessToken: `local-${crypto.randomUUID()}`,
    refreshToken,
    tokenType: "Bearer",
    expiresIn: expiresInSeconds,
    refreshTokenExpiresIn: refreshTokenExpiresInSeconds,
    user: authUser,
  };
}

async function apiRequest(
  endpoint: string,
  body: LoginRequest | RegisterRequest
): Promise<AuthResponse> {
  const encryptedBody = { ...body, password: await encryptPassword(body.password) };
  const response = await fetch(getAuthEndpoint(endpoint), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(encryptedBody),
  });

  const data: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const errorData = data as {
      message?: string;
      error?: string;
    } | null;

    throw new Error(
      errorData?.message || errorData?.error || `Request failed with status ${response.status}`
    );
  }

  return data as AuthResponse;
}

interface RefreshTokenResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
  refreshTokenExpiresIn?: number;
}

export const authService = {
  async register(request: RegisterRequest): Promise<AuthResponse> {
    if (!env.useLocalStorage) {
      return apiRequest("/auth/register", request);
    }

    const users = getLocalUsers();
    const email = request.email.trim().toLowerCase();

    const existingUser = users.find((user) => user.email === email);

    if (existingUser) {
      throw new Error("An account with this email already exists.");
    }

    const salt = generateSalt();
    const passwordHash = await hashPassword(request.password, salt);

    const newUser: LocalUser = {
      id: crypto.randomUUID(),
      name: request.name.trim(),
      email,
      role: "CUSTOMER",
      passwordHash,
      passwordSalt: salt,
    };

    users.push(newUser);
    saveLocalUsers(users);

    return createAuthResponse(newUser, 300, 24 * 60 * 60);
  },

  async login(request: LoginRequest): Promise<AuthResponse> {
    if (!env.useLocalStorage) {
      return apiRequest("/auth/login", request);
    }

    const email = request.email.trim().toLowerCase();
    const users = getLocalUsers();

    const user = users.find((item) => item.email === email);

    if (!user) {
      throw new Error("Invalid email or password.");
    }

    const passwordHash = await hashPassword(request.password, user.passwordSalt);

    if (passwordHash !== user.passwordHash) {
      throw new Error("Invalid email or password.");
    }

    const refreshTokenExpiresIn = request.rememberMe ? 7 * 24 * 60 * 60 : 24 * 60 * 60;

    return createAuthResponse(user, 300, refreshTokenExpiresIn);
  },

  async refresh(refreshToken: string): Promise<RefreshTokenResponse> {
    if (env.useLocalStorage) {
      const storedRefreshToken = getRefreshToken();
      const storedUser = getUser();

      if (
        !storedRefreshToken ||
        storedRefreshToken !== refreshToken ||
        !storedUser ||
        !isRefreshTokenValid(getRefreshTokenExpiry())
      ) {
        throw new Error("Invalid refresh token");
      }

      return {
        accessToken: `local-${crypto.randomUUID()}`,
        refreshToken: `local-refresh-${crypto.randomUUID()}`,
        tokenType: "Bearer",
        expiresIn: 300,
        refreshTokenExpiresIn: 24 * 60 * 60,
      };
    }

    const response = await fetch(getAuthEndpoint("/auth/refresh"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify({ refreshToken }),
    });

    const data: unknown = await response.json().catch(() => null);

    if (!response.ok) {
      const errorData = data as {
        message?: string;
        error?: string;
      } | null;

      throw new Error(
        errorData?.message || errorData?.error || `Request failed with status ${response.status}`
      );
    }

    return data as RefreshTokenResponse;
  },

  async forgotPassword(email: string): Promise<void> {
    if (env.useLocalStorage) {
      return;
    }

    const response = await fetch(getAuthEndpoint("/auth/forgot-password"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email }),
    });

    const data: unknown = await response.json().catch(() => null);

    if (!response.ok) {
      const errorData = data as {
        message?: string;
        error?: string;
      } | null;

      throw new Error(
        errorData?.message || errorData?.error || `Request failed with status ${response.status}`
      );
    }
  },

  async resetPassword(email: string, newPassword: string): Promise<void> {
    if (env.useLocalStorage) {
      return;
    }

    const response = await fetch(getAuthEndpoint("/auth/reset-password"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email, newPassword: await encryptPassword(newPassword) }),
    });

    const data: unknown = await response.json().catch(() => null);

    if (!response.ok) {
      const errorData = data as {
        message?: string;
        error?: string;
      } | null;

      throw new Error(
        errorData?.message || errorData?.error || `Request failed with status ${response.status}`
      );
    }
  },
};
