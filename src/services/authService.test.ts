import { afterEach, expect, it, vi } from "vitest";

function toBase64(bytes: ArrayBuffer): string {
  return btoa(Array.from(new Uint8Array(bytes), (byte) => String.fromCharCode(byte)).join(""));
}

function fromBase64(value: string): ArrayBuffer {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes.buffer;
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

it("sends an RSA-OAEP ciphertext instead of the login password", async () => {
  vi.stubEnv("VITE_DATA_SOURCE", "api");

  const keyPair = await crypto.subtle.generateKey(
    {
      name: "RSA-OAEP",
      modulusLength: 2048,
      publicExponent: Uint8Array.of(1, 0, 1),
      hash: "SHA-256",
    },
    true,
    ["encrypt", "decrypt"]
  );
  const publicKey = toBase64(await crypto.subtle.exportKey("spki", keyPair.publicKey));
  let loginBody: BodyInit | null | undefined;
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    if (String(input).endsWith("/auth/public-key")) {
      return {
        ok: true,
        json: async () => ({ publicKey }),
      } as Response;
    }

    loginBody = init?.body;
    return {
      ok: true,
      json: async () => ({
        accessToken: "access",
        refreshToken: "refresh",
        tokenType: "Bearer",
        expiresIn: 300,
        user: { id: "1", name: "Test", email: "test@example.com", role: "CUSTOMER" },
      }),
    } as unknown as Response;
  });
  vi.stubGlobal("fetch", fetchMock);

  vi.resetModules();
  const { authService } = await import("./authService");
  await authService.login({
    email: "test@example.com",
    password: "test",
    rememberMe: false,
  });

  const loginRequest = JSON.parse(String(loginBody)) as {
    email: string;
    password: string;
    rememberMe: boolean;
  };
  const decryptedPassword = await crypto.subtle.decrypt(
    { name: "RSA-OAEP" },
    keyPair.privateKey,
    fromBase64(loginRequest.password)
  );

  expect(loginRequest.email).toBe("test@example.com");
  expect(loginRequest.rememberMe).toBe(false);
  expect(loginRequest.password).not.toBe("test");
  expect(new TextDecoder().decode(decryptedPassword)).toBe("test");
});
