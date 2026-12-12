export const ADMIN_SESSION_COOKIE = "rana_admin_session";
export const ADMIN_SESSION_MAX_AGE_SECONDS = 60 * 60 * 24;

const encoder = new TextEncoder();

export function getConfiguredAdminPassword(): string | null {
  const password = process.env.ADMIN_PASSWORD;
  if (!password || password.trim().length === 0) {
    return null;
  }
  return password;
}

export function getSessionSecret(): string | null {
  const explicitSecret = process.env.ADMIN_SESSION_SECRET;
  if (explicitSecret && explicitSecret.trim().length > 0) {
    return explicitSecret;
  }
  return getConfiguredAdminPassword();
}

export function constantTimeEqual(a: string, b: string): boolean {
  const bytesA = encoder.encode(a);
  const bytesB = encoder.encode(b);
  const maxLen = Math.max(bytesA.length, bytesB.length);
  let diff = bytesA.length ^ bytesB.length;
  for (let i = 0; i < maxLen; i += 1) {
    const byteA = i < bytesA.length ? bytesA[i] : 0;
    const byteB = i < bytesB.length ? bytesB[i] : 0;
    diff |= byteA ^ byteB;
  }
  return diff === 0;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(input: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(input)) {
    return null;
  }
  const padded = input + "=".repeat((4 - (input.length % 4)) % 4);
  const base64 = padded.replace(/-/g, "+").replace(/_/g, "/");
  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

async function signPayload(payload: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(payload));
  return bytesToBase64Url(new Uint8Array(signature));
}

export async function createAdminSessionToken(
  secret: string,
  ttlSeconds: number = ADMIN_SESSION_MAX_AGE_SECONDS
): Promise<string> {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const exp = nowSeconds + ttlSeconds;
  const nonceBytes = new Uint8Array(12);
  crypto.getRandomValues(nonceBytes);
  const payload = JSON.stringify({
    sub: "admin",
    iat: nowSeconds,
    exp,
    jti: bytesToBase64Url(nonceBytes),
  });
  const encodedPayload = bytesToBase64Url(encoder.encode(payload));
  const signature = await signPayload(encodedPayload, secret);
  return `${encodedPayload}.${signature}`;
}

export async function verifyAdminSessionToken(
  token: string | undefined | null,
  secret: string | null
): Promise<boolean> {
  if (!token || !secret) {
    return false;
  }
  const parts = token.split(".");
  if (parts.length !== 2) {
    return false;
  }
  const [encodedPayload, providedSignature] = parts;
  if (!encodedPayload || !providedSignature) {
    return false;
  }
  const expectedSignature = await signPayload(encodedPayload, secret);
  if (!constantTimeEqual(providedSignature, expectedSignature)) {
    return false;
  }
  const payloadBytes = base64UrlToBytes(encodedPayload);
  if (!payloadBytes) {
    return false;
  }
  try {
    const parsed = JSON.parse(new TextDecoder().decode(payloadBytes)) as {
      sub?: unknown;
      exp?: unknown;
    };
    if (parsed.sub !== "admin" || typeof parsed.exp !== "number") {
      return false;
    }
    const nowSeconds = Math.floor(Date.now() / 1000);
    return parsed.exp > nowSeconds;
  } catch {
    return false;
  }
}

export function sanitizeAdminNextPath(rawNext: string | null | undefined): string {
  if (!rawNext) {
    return "/admin";
  }
  const trimmed = rawNext.trim();
  if (trimmed !== "/admin" && !trimmed.startsWith("/admin/")) {
    return "/admin";
  }
  if (trimmed.startsWith("//") || trimmed.includes("\\")) {
    return "/admin";
  }
  if (trimmed === "/admin/login" || trimmed.startsWith("/admin/login?") || trimmed.startsWith("/admin/login/")) {
    return "/admin";
  }
  return trimmed;
}
