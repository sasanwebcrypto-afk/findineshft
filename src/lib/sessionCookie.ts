export const SESSION_COOKIE_NAME = "findine_session";
export const ADMIN_COOKIE_NAME = "findine_admin_token";

const SECRET =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.RESEND_API_KEY ||
  "findine-prod-session-secret-2026";

export interface SessionPayload {
  email: string;
  tenant_code: string;
  role: string;
  exp: number;
}

async function hmacHex(data: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(SECRET),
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

export async function signSessionToken(payload: Omit<SessionPayload, "exp">): Promise<string> {
  const full: SessionPayload = {
    ...payload,
    email: payload.email.trim().toLowerCase(),
    tenant_code: payload.tenant_code.trim().toUpperCase(),
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
  };
  const body = toBase64Url(JSON.stringify(full));
  const sig = await hmacHex(body);
  return `${body}.${sig}`;
}

export async function verifySessionToken(token?: string | null): Promise<SessionPayload | null> {
  if (!token || !token.includes(".")) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  try {
    const expected = await hmacHex(body);
    if (sig !== expected) return null;
    const parsed = JSON.parse(fromBase64Url(body)) as SessionPayload;
    if (!parsed?.email || !parsed?.exp || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
