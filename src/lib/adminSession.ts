import type { AdminSessionPayload } from "@/lib/adminTypes";

export const ADMIN_COOKIE_NAME = "findine_admin_token";

function getAdminSigningSecret(): string {
  return (
    process.env.FINDINE_ADMIN_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.RESEND_API_KEY ||
    "findine-ephemeral-runtime-key"
  );
}

async function hmacHex(data: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(getAdminSigningSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(data));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  bytes.forEach((b) => {
    bin += String.fromCharCode(b);
  });
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(b64: string): string {
  const norm = b64.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(norm);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function constantTimeEq(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function signAdminSession(
  payload: Omit<AdminSessionPayload, "exp">,
  ttlHours = 24
): Promise<string> {
  const safeHours = Math.max(1, Math.min(168, Number(ttlHours) || 24));
  const full: AdminSessionPayload = {
    ...payload,
    email: payload.email.trim().toLowerCase(),
    exp: Date.now() + safeHours * 60 * 60 * 1000,
  };
  const body = toBase64Url(JSON.stringify(full));
  const sig = await hmacHex(body);
  return `${body}.${sig}`;
}

export async function verifyAdminSession(
  token?: string | null
): Promise<AdminSessionPayload | null> {
  if (!token || !token.includes(".")) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;
  try {
    const expected = await hmacHex(body);
    if (!constantTimeEq(sig, expected)) return null;
    const parsed = JSON.parse(fromBase64Url(body)) as AdminSessionPayload;
    if (!parsed?.sub || !parsed?.email || !parsed?.role || !parsed?.exp) {
      return null;
    }
    if (parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}
