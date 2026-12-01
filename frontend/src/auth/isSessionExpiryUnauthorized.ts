/** Paths that answer 401 for bad credentials, not for an expired session. */
const CREDENTIAL_UNAUTHORIZED_PATHS = new Set([
  "/api/auth/login",
  "/api/auth/change-password-first-login",
]);

export type SessionExpiryRequest = {
  status: number;
  url: string;
  sentAuthorization: boolean;
};

function pathnameOf(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return "";
  try {
    const parsed =
      trimmed.startsWith("http://") || trimmed.startsWith("https://")
        ? new URL(trimmed)
        : new URL(trimmed, "http://localhost");
    return parsed.pathname;
  } catch {
    const withoutQuery = trimmed.split("?")[0]?.split("#")[0] ?? "";
    return withoutQuery.startsWith("/") ? withoutQuery : `/${withoutQuery}`;
  }
}

/**
 * 401 from a call that sent Authorization ends the session.
 * 403 (wrong role) and credential endpoints do not.
 */
export function isSessionExpiryUnauthorized(request: SessionExpiryRequest): boolean {
  if (request.status !== 401 || !request.sentAuthorization) return false;
  const path = pathnameOf(request.url).replace(/\/+$/, "") || "/";
  return !CREDENTIAL_UNAUTHORIZED_PATHS.has(path);
}
