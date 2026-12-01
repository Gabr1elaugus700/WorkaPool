import { jwtDecode } from "jwt-decode";

export type JwtLifetime = {
  expired: boolean;
  unreadable: boolean;
  /** Unix seconds. Null when the payload has no numeric `exp`. */
  expSeconds: number | null;
};

type ExpClaim = {
  exp?: unknown;
};

const UNREADABLE: JwtLifetime = {
  expired: false,
  unreadable: true,
  expSeconds: null,
};

/**
 * Client-side read of the JWT `exp` claim. Does not verify the signature.
 * A missing `exp` is not treated as expired.
 */
export function readJwtLifetime(token: string, nowMs: number = Date.now()): JwtLifetime {
  try {
    const payload = jwtDecode<ExpClaim>(token);
    if (payload.exp === undefined) {
      return { expired: false, unreadable: false, expSeconds: null };
    }
    if (typeof payload.exp !== "number" || !Number.isFinite(payload.exp)) {
      return UNREADABLE;
    }
    const nowSeconds = Math.floor(nowMs / 1000);
    return {
      expired: nowSeconds >= payload.exp,
      unreadable: false,
      expSeconds: payload.exp,
    };
  } catch {
    return UNREADABLE;
  }
}
