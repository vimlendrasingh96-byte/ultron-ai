import "server-only";

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(
  key: string,
  limit = 60,
  windowMs = 60_000
): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1 };
  }
  if (bucket.count >= limit) {
    return { allowed: false, remaining: 0 };
  }
  bucket.count += 1;
  return { allowed: true, remaining: limit - bucket.count };
}

export function sanitizeText(input: string, maxLength = 4000): string {
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, maxLength);
}

export function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function getClientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim() || "local";
  }
  return request.headers.get("x-real-ip") || "local";
}

const SHELL_COMMAND_PATTERNS = [
  /\b(rm\s+-rf|sudo\s+|chmod\s+|chown\s+|mkfs|dd\s+if=|shutdown|reboot)\b/i,
  /\b(execute|run)\s+(command|shell|bash|terminal|script|powershell|cmd)\b/i,
  /`[^`]+`|\$\([^)]+\)/,
];

export function looksLikeCommandRequest(text: string): boolean {
  return SHELL_COMMAND_PATTERNS.some((pattern) => pattern.test(text));
}

export function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}
