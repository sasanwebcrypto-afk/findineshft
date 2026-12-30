export const SESSION_COOKIE_NAME = "findine_session";
export const ADMIN_COOKIE_NAME = "findine_admin_token";

function getSessionSecret(): string | null {
  const s =
    process.env.FINDINE_SESSION_SECRET ||
    process.env.FINDINE_ADMIN_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.RESEND_API_KEY ||
    "";
  if (s) return s;
  if (process.env.NODE_ENV !== "production") {
    return "findine-dev-local-session-secret";
  }
  return null;
}

export interface SessionPayload {
  email: string;
  tenant_code: string;
  role: string;
  exp: number;
}

function constantTimeEq(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function hmacHex(data: string): Promise<string | null> {
  const secret = getSessionSecret();
  if (!secret) return null;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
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

export async function signSessionToken(
  payload: Omit<SessionPayload, "exp">,
  ttlMs = 1000 * 60 * 60 * 24 * 7
): Promise<string> {
  const full: SessionPayload = {
    ...payload,
    email: payload.email.trim().toLowerCase(),
    tenant_code: payload.tenant_code.trim().toUpperCase(),
    exp: Date.now() + ttlMs,
  };
  const body = toBase64Url(JSON.stringify(full));
  const sig = await hmacHex(body);
  if (!sig) {
    throw new Error("Server session secret is not configured.");
  }
  return `${body}.${sig}`;
}

export async function verifySessionToken(token?: string | null): Promise<SessionPayload | null> {
  if (!token || !token.includes(".")) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;
  try {
    const expected = await hmacHex(body);
    if (!expected || !constantTimeEq(sig, expected)) return null;
    const parsed = JSON.parse(fromBase64Url(body)) as SessionPayload;
    if (!parsed?.email || !parsed?.exp || typeof parsed.exp !== "number" || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
