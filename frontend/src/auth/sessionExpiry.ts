const NOTICE_KEY = "workapool-session-expired";
const EVENT_NAME = "workapool:session-expired";

let latched = false;

function removeStoredToken(): void {
  try {
    localStorage.removeItem("token");
  } catch {
    /* ignore */
  }
}

function bearerToken(authorizationHeader: string | null): string | null {
  if (!authorizationHeader) return null;
  const match = /^Bearer\s+(\S+)$/i.exec(authorizationHeader.trim());
  return match?.[1] ?? null;
}

function expire(): void {
  removeStoredToken();
  if (latched) return;
  latched = true;
  try {
    sessionStorage.setItem(NOTICE_KEY, "1");
  } catch {
    /* ignore */
  }
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(EVENT_NAME));
}

function expireIfCurrent(authorizationHeader: string | null): void {
  const requestToken = bearerToken(authorizationHeader);
  if (!requestToken) return;
  let current: string | null = null;
  try {
    current = localStorage.getItem("token");
  } catch {
    return;
  }
  if (requestToken !== current) return;
  expire();
}

function subscribe(handler: () => void): () => void {
  const listener = () => handler();
  window.addEventListener(EVENT_NAME, listener);
  return () => window.removeEventListener(EVENT_NAME, listener);
}

function consumeNotice(): boolean {
  try {
    if (sessionStorage.getItem(NOTICE_KEY) !== "1") return false;
    sessionStorage.removeItem(NOTICE_KEY);
    return true;
  } catch {
    return false;
  }
}

/** Allows a later expiry after a successful login. */
function resume(): void {
  latched = false;
  try {
    sessionStorage.removeItem(NOTICE_KEY);
  } catch {
    /* ignore */
  }
}

export const sessionExpiry = {
  message: "Sua sessão expirou. Faça login novamente.",
  expire,
  expireIfCurrent,
  subscribe,
  consumeNotice,
  resume,
};
