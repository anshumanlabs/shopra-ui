const authRefreshCallbackRef: { current: (() => Promise<boolean>) | null } = { current: null };

export function setAuthRefreshCallback(callback: () => Promise<boolean>): void {
  authRefreshCallbackRef.current = callback;
}

export function clearAuthRefreshCallback(): void {
  authRefreshCallbackRef.current = null;
}

export async function tryRefreshAuth(): Promise<boolean> {
  if (authRefreshCallbackRef.current) {
    return authRefreshCallbackRef.current();
  }
  return false;
}
