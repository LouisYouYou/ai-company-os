const SENSITIVE_KEYS = new Set([
  "api_key", "apikey", "api-key",
  "token", "access_token", "refresh_token", "auth_token",
  "secret", "client_secret",
  "password", "passwd", "pwd",
  "private_key", "privatekey",
  "credentials",
  "authorization",
  "bearer",
]);

const SENSITIVE_VALUE_PATTERNS = [
  /sk-[a-zA-Z0-9]{20,}/,          // Anthropic/OpenAI keys
  /ghp_[a-zA-Z0-9]{36}/,          // GitHub PATs
  /Bearer\s+[A-Za-z0-9\-._~+/]+=*/,
  /eyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+/, // JWT
];

export function maskSecrets<T>(obj: T): T {
  if (obj === null || obj === undefined) return obj;

  if (typeof obj === "string") {
    return maskString(obj) as T;
  }

  if (Array.isArray(obj)) {
    return obj.map((item) => maskSecrets(item)) as T;
  }

  if (typeof obj === "object") {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
      const lowerKey = key.toLowerCase().replace(/[-_.]/g, "");
      if (SENSITIVE_KEYS.has(lowerKey) || SENSITIVE_KEYS.has(key.toLowerCase())) {
        result[key] = "[REDACTED]";
      } else {
        result[key] = maskSecrets(value);
      }
    }
    return result as T;
  }

  return obj;
}

function maskString(value: string): string {
  let masked = value;
  for (const pattern of SENSITIVE_VALUE_PATTERNS) {
    masked = masked.replace(pattern, "[REDACTED]");
  }
  return masked;
}
