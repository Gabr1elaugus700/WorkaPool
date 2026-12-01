import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isSessionExpiryUnauthorized } from "./isSessionExpiryUnauthorized";
import { readJwtLifetime } from "./readJwtLifetime";
import { sessionExpiry } from "./sessionExpiry";

const nowMs = 1_700_000_000_000;
const nowSeconds = Math.floor(nowMs / 1000);

function encodeSegment(value: object): string {
  const json = JSON.stringify(value);
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function jwt(payload: object): string {
  return `${encodeSegment({ alg: "none", typ: "JWT" })}.${encodeSegment(payload)}.sig`;
}

describe("readJwtLifetime", () => {
  it("treats an exp in the past as expired", () => {
    const life = readJwtLifetime(jwt({ exp: nowSeconds - 10 }), nowMs);
    assert.equal(life.expired, true);
    assert.equal(life.unreadable, false);
    assert.equal(life.expSeconds, nowSeconds - 10);
  });

  it("treats exp equal to the current second as expired", () => {
    const life = readJwtLifetime(jwt({ exp: nowSeconds }), nowMs);
    assert.equal(life.expired, true);
    assert.equal(life.unreadable, false);
  });

  it("treats a future exp as active", () => {
    const life = readJwtLifetime(jwt({ exp: nowSeconds + 3600 }), nowMs);
    assert.equal(life.expired, false);
    assert.equal(life.unreadable, false);
    assert.equal(life.expSeconds, nowSeconds + 3600);
  });

  it("does not treat a token without exp as expired", () => {
    const life = readJwtLifetime(jwt({ id: "user-1", role: "USER" }), nowMs);
    assert.equal(life.expired, false);
    assert.equal(life.unreadable, false);
    assert.equal(life.expSeconds, null);
  });

  it("marks a malformed token as unreadable", () => {
    const life = readJwtLifetime("not-a-jwt", nowMs);
    assert.equal(life.unreadable, true);
    assert.equal(life.expired, false);
    assert.equal(life.expSeconds, null);
  });
});

describe("isSessionExpiryUnauthorized", () => {
  it("treats 401 on an authenticated API call as session expiry", () => {
    assert.equal(
      isSessionExpiryUnauthorized({
        status: 401,
        url: "http://192.168.0.32:3001/api/orders",
        sentAuthorization: true,
      }),
      true,
    );
  });

  it("does not treat 403 as session expiry", () => {
    assert.equal(
      isSessionExpiryUnauthorized({
        status: 403,
        url: "/api/users",
        sentAuthorization: true,
      }),
      false,
    );
  });

  it("does not treat login or first-password 401 as session expiry", () => {
    assert.equal(
      isSessionExpiryUnauthorized({
        status: 401,
        url: "/api/auth/login",
        sentAuthorization: true,
      }),
      false,
    );
    assert.equal(
      isSessionExpiryUnauthorized({
        status: 401,
        url: "http://192.168.0.32:3030/api/auth/login?redirect=%2F",
        sentAuthorization: true,
      }),
      false,
    );
    assert.equal(
      isSessionExpiryUnauthorized({
        status: 401,
        url: "/api/auth/change-password-first-login",
        sentAuthorization: true,
      }),
      false,
    );
  });

  it("ignores 401 when the request did not send Authorization", () => {
    assert.equal(
      isSessionExpiryUnauthorized({
        status: 401,
        url: "/api/orders",
        sentAuthorization: false,
      }),
      false,
    );
  });
});

describe("sessionExpiry message", () => {
  it("uses the pt-BR expiry copy", () => {
    assert.equal(sessionExpiry.message, "Sua sessão expirou. Faça login novamente.");
  });
});
