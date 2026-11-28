import crypto from "crypto";
import dns from "dns/promises";
import net from "net";

const ALGO = "aes-256-gcm";
const GRAPH_VERSION = "v21.0";

export { GRAPH_VERSION };

const SAFE_ID_RE = /^[A-Za-z0-9_.-]{1,128}$/;

export function isValidExternalId(value: unknown): value is string {
  return typeof value === "string" && SAFE_ID_RE.test(value.trim());
}

/**
 * Derives a stable 32-byte AES key from server environment secrets.
 * In production, set TOKEN_ENCRYPTION_KEY (32+ random chars) in .env.local.
 */
function getEncryptionKey(): Buffer {
  const secret =
    process.env.TOKEN_ENCRYPTION_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    `ar-automation-local-dev-${process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "key"}`;

  return crypto
    .createHash("sha256")
    .update(`ar-automation:v1:${secret}`)
    .digest();
}

export function sealJson(payload: unknown): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGO, key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), "utf8");
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

export function unsealJson<T>(token: string | undefined | null): T | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const [ivB64, tagB64, dataB64] = parts;
    const key = getEncryptionKey();
    const iv = Buffer.from(ivB64, "base64url");
    const tag = Buffer.from(tagB64, "base64url");
    const data = Buffer.from(dataB64, "base64url");
    if (iv.length !== 12 || tag.length !== 16) return null;

    const decipher = crypto.createDecipheriv(ALGO, key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(data), decipher.final()]);
    return JSON.parse(decrypted.toString("utf8")) as T;
  } catch {
    return null;
  }
}

export function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function generatePkcePair(): {
  state: string;
  codeVerifier: string;
  codeChallenge: string;
} {
  const state = crypto.randomBytes(32).toString("base64url");
  const codeVerifier = crypto.randomBytes(48).toString("base64url");
  const codeChallenge = crypto
    .createHash("sha256")
    .update(codeVerifier)
    .digest("base64url");
  return { state, codeVerifier, codeChallenge };
}

function isPrivateOrReservedIp(ip: string): boolean {
  const cleaned = ip.replace(/^::ffff:/i, "");
  if (net.isIPv4(cleaned)) {
    const parts = cleaned.split(".").map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true; // multicast / reserved
    return false;
  }

  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (
      lower === "::" ||
      lower === "::1" ||
      lower.startsWith("fc") ||
      lower.startsWith("fd") ||
      lower.startsWith("fe80:") ||
      lower.startsWith("ff")
    ) {
      return true;
    }
    return false;
  }

  return true;
}

/**
 * Validates that a user-supplied URL is a safe public HTTPS URL (prevents SSRF).
 */
export async function assertSafePublicHttpsUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error("Invalid media URL format.");
  }

  if (parsed.protocol !== "https:") {
    throw new Error("Media URL must use HTTPS.");
  }

  if (parsed.username || parsed.password) {
    throw new Error("Media URL must not contain embedded credentials.");
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal")
  ) {
    throw new Error("Local or internal hostnames are not allowed.");
  }

  if (net.isIP(hostname) && isPrivateOrReservedIp(hostname)) {
    throw new Error("Private or reserved IP addresses are not allowed.");
  }

  try {
    const records = await dns.lookup(hostname, { all: true });
    if (!records.length || records.some((r) => isPrivateOrReservedIp(r.address))) {
      throw new Error("Media URL resolves to a restricted network address.");
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes("restricted")) {
      throw err;
    }
    throw new Error("Could not resolve media URL hostname.");
  }

  return parsed;
}

export function getCookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

export function getRequestOrigin(req: Request): string {
  const url = new URL(req.url);
  const forwardedHost = req.headers.get("x-forwarded-host");
  const forwardedProto = req.headers.get("x-forwarded-proto");
  if (forwardedHost) {
    const proto = forwardedProto === "https" ? "https" : url.protocol.replace(":", "");
    return `${proto}://${forwardedHost}`;
  }
  return url.origin;
}

export function sanitizeApiError(err: unknown, fallback: string): string {
  const msg = err instanceof Error ? err.message : String(err || "");
  if (!msg) return fallback;
  // Strip any accidental Bearer/OAuth/EAAG/GOCSPX/ya29 token fragments
  return msg
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]")
    .replace(/EAAG[A-Za-z0-9]+/g, "EAAG[REDACTED]")
    .replace(/ya29\.[A-Za-z0-9._-]+/g, "ya29.[REDACTED]")
    .replace(/GOCSPX-[A-Za-z0-9._-]+/g, "GOCSPX-[REDACTED]")
    .slice(0, 300);
}
