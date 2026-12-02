import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { mapLoginFailure } from "./mapLoginFailure";

describe("mapLoginFailure", () => {
  it("maps a network failure without reading a server payload", () => {
    assert.equal(
      mapLoginFailure({ flow: "login", network: true }),
      "Não foi possível conectar ao servidor.",
    );
  });

  it("maps invalid credentials, inactive users, and outages by code", () => {
    assert.equal(
      mapLoginFailure({ flow: "login", status: 401, code: "AUTH_INVALID_CREDENTIALS" }),
      "Usuário ou senha inválidos.",
    );
    assert.equal(
      mapLoginFailure({ flow: "login", status: 403, code: "AUTH_USER_INACTIVE" }),
      "Usuário inativo. Procure o administrador.",
    );
    assert.equal(
      mapLoginFailure({ flow: "login", status: 503, code: "AUTH_SERVICE_UNAVAILABLE" }),
      "Serviço temporariamente indisponível.",
    );
  });

  it("maps a generic 500 without echoing the body", () => {
    assert.equal(
      mapLoginFailure({ flow: "login", status: 500, code: "AUTH_INTERNAL_ERROR" }),
      "Não foi possível entrar. Tente novamente.",
    );
  });

  it("maps first-login password failures", () => {
    assert.equal(
      mapLoginFailure({ flow: "change-password", status: 404, code: "AUTH_USER_NOT_FOUND" }),
      "Usuário não encontrado.",
    );
    assert.equal(
      mapLoginFailure({
        flow: "change-password",
        status: 409,
        code: "AUTH_PASSWORD_ALREADY_CHANGED",
      }),
      "Senha já foi alterada anteriormente.",
    );
    assert.equal(
      mapLoginFailure({ flow: "change-password", status: 500 }),
      "Não foi possível alterar a senha. Tente novamente.",
    );
  });
});
