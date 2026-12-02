let authRefreshCallback: (() => Promise<boolean>) | null = null;

export function setAuthRefreshCallback(callback: () => Promise<boolean>): void {
  authRefreshCallback = callback;
}

export function clearAuthRefreshCallback(): void {
  authRefreshCallback = null;
}

export async function tryRefreshAuth(): Promise<boolean> {
  if (authRefreshCallback) {
    return authRefreshCallback();
  }
  return false;
}
