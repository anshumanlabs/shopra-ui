import { env } from "../config/env";

import { tryRefreshAuth } from "./authRefresh";

type RequestOptions = RequestInit & {
  token?: string;
  skipAuthRefresh?: boolean;
  skipProactiveRefresh?: boolean;
};

export class ApiError extends Error {
  public readonly status: number;
  public readonly details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);

    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

export class NetworkError extends Error {
  public readonly isOffline: boolean;

  constructor(message: string, isOffline: boolean) {
    super(message);

    this.name = "NetworkError";
    this.isOffline = isOffline;
  }
}

async function readError(response: Response): Promise<ApiError> {
  const text = await response.text();

  if (!text) {
    return new ApiError(`Request failed with status ${response.status}`, response.status);
  }

  try {
    const body: unknown = JSON.parse(text);

    if (body && typeof body === "object") {
      const data = body as {
        message?: string;
        error?: string;
        detail?: string;
      };

      return new ApiError(
        data.message || data.detail || data.error || response.statusText,
        response.status,
        body
      );
    }
  } catch {
    // The server returned plain text rather than JSON.
  }

  return new ApiError(text, response.status);
}

let isOnline = true;

function setOnline(status: boolean) {
  if (status === isOnline) {
    return;
  }

  isOnline = status;
}

window.addEventListener("online", () => setOnline(true));
window.addEventListener("offline", () => setOnline(false));

async function request<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const {
    token,
    headers: suppliedHeaders,
    skipAuthRefresh,
    skipProactiveRefresh,
    ...requestOptions
  } = options;

  if (!isOnline) {
    throw new NetworkError("You appear to be offline. Please check your connection.", true);
  }

  const headers = new Headers(suppliedHeaders);

  if (requestOptions.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  headers.set("Accept", "application/json");

  // Proactively refresh an access token that is nearing expiration so the
  // outgoing request carries a fresh token and avoids an unnecessary 401
  // round-trip. Only refresh when the token being sent matches the stored one.
  let currentToken = token;
  if (!skipProactiveRefresh && currentToken) {
    const { getAccessToken, getAccessTokenExpiry, isAccessTokenNearExpiry } =
      await import("../utils/tokenStorage");
    const storedToken = getAccessToken();
    if (
      storedToken &&
      storedToken === currentToken &&
      isAccessTokenNearExpiry(getAccessTokenExpiry())
    ) {
      const refreshed = await tryRefreshAuth();
      if (refreshed) {
        const newToken = getAccessToken();
        if (newToken && newToken !== currentToken) {
          currentToken = newToken;
        }
      }
    }
  }

  const attemptRequest = async (currentToken?: string): Promise<T> => {
    const requestHeaders = new Headers(headers);
    if (currentToken) {
      requestHeaders.set("Authorization", `Bearer ${currentToken}`);
    }

    const response = await fetch(`${env.apiBaseUrl}${endpoint}`, {
      ...requestOptions,
      headers: requestHeaders,
      credentials: "include",
    });

    if (response.status === 401 && !skipAuthRefresh) {
      const refreshed = await tryRefreshAuth();
      if (refreshed) {
        const { getAccessToken } = await import("../utils/tokenStorage");
        const newToken = getAccessToken();
        if (newToken && newToken !== currentToken) {
          return attemptRequest(newToken);
        }
      }
      throw new ApiError("Unauthorized", 401, await response.text());
    }

    if (!response.ok) {
      throw await readError(response);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    const contentType = response.headers.get("content-type") || "";

    if (!contentType.includes("application/json")) {
      return (await response.text()) as T;
    }

    return (await response.json()) as T;
  };

  try {
    return await attemptRequest(currentToken);
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }

    if (err instanceof TypeError) {
      setOnline(false);
      throw new NetworkError(
        "Unable to reach the server. Please check your connection or try again later.",
        false
      );
    }

    throw err;
  }
}

export const apiClient = {
  get: <T>(url: string, token?: string, skipAuthRefresh = false, skipProactiveRefresh = false) =>
    request<T>(url, { method: "GET", token, skipAuthRefresh, skipProactiveRefresh }),

  post: <T>(
    url: string,
    body?: unknown,
    token?: string,
    skipAuthRefresh = false,
    skipProactiveRefresh = false
  ) =>
    request<T>(url, {
      method: "POST",
      body: body === undefined ? undefined : JSON.stringify(body),
      token,
      skipAuthRefresh,
      skipProactiveRefresh,
    }),

  put: <T>(
    url: string,
    body?: unknown,
    token?: string,
    skipAuthRefresh = false,
    skipProactiveRefresh = false
  ) =>
    request<T>(url, {
      method: "PUT",
      body: body === undefined ? undefined : JSON.stringify(body),
      token,
      skipAuthRefresh,
      skipProactiveRefresh,
    }),

  patch: <T>(
    url: string,
    body?: unknown,
    token?: string,
    skipAuthRefresh = false,
    skipProactiveRefresh = false
  ) =>
    request<T>(url, {
      method: "PATCH",
      body: body === undefined ? undefined : JSON.stringify(body),
      token,
      skipAuthRefresh,
      skipProactiveRefresh,
    }),

  delete: (url: string, token?: string, skipAuthRefresh = false, skipProactiveRefresh = false) =>
    request<void>(url, { method: "DELETE", token, skipAuthRefresh, skipProactiveRefresh }),
};
