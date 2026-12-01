import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { AppError } from "../../../../src/utils/AppError";
import { mapAuthFailure } from "../../../../src/features/users/services/mapAuthFailure";

class PrismaClientKnownRequestError extends Error {
  code: string;

  constructor(message: string, code: string) {
    super(message);
    this.name = "PrismaClientKnownRequestError";
    this.code = code;
  }
}

class PrismaClientInitializationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PrismaClientInitializationError";
  }
}

const leakedMessage =
  "Invalid prisma.user.findUnique() invocation in C:\\Users\\gabriel\\WorkaPool\\backend\\src\\features\\users\\services\\userService.ts:31:38\nCan't reach database server at localhost:5435";

describe("mapAuthFailure", () => {
  it("preserves domain AppError status and code", () => {
    const mapped = mapAuthFailure(
      new AppError({
        message: "Usuário ou senha inválidos.",
        statusCode: 401,
        code: "AUTH_INVALID_CREDENTIALS",
      }),
      "login",
    );

    assert.equal(mapped.statusCode, 401);
    assert.equal(mapped.code, "AUTH_INVALID_CREDENTIALS");
    assert.equal(mapped.message, "Usuário ou senha inválidos.");
  });

  it("hides a Prisma database outage behind a safe 503", () => {
    const mapped = mapAuthFailure(
      new PrismaClientKnownRequestError(leakedMessage, "P1001"),
      "login",
    );

    assert.equal(mapped.statusCode, 503);
    assert.equal(mapped.code, "AUTH_SERVICE_UNAVAILABLE");
    assert.equal(mapped.message, "Serviço temporariamente indisponível.");
    assert.equal(mapped.message.includes("localhost:5435"), false);
    assert.equal(mapped.message.includes("userService.ts"), false);
    assert.equal(JSON.stringify(mapped.details).includes("localhost"), false);
  });

  it("treats Prisma initialization failures as service unavailable", () => {
    const mapped = mapAuthFailure(new PrismaClientInitializationError(leakedMessage), "login");

    assert.equal(mapped.code, "AUTH_SERVICE_UNAVAILABLE");
    assert.equal(mapped.message.includes("Can't reach database server"), false);
  });

  it("does not echo unexpected errors", () => {
    const mapped = mapAuthFailure(new Error(leakedMessage.replace("Can't reach database server", "boom")), "login");

    assert.equal(mapped.statusCode, 500);
    assert.equal(mapped.code, "AUTH_INTERNAL_ERROR");
    assert.equal(mapped.message, "Não foi possível entrar. Tente novamente.");
    assert.equal(mapped.message.includes("userService.ts"), false);
  });

  it("uses the password-change copy for unexpected failures", () => {
    const mapped = mapAuthFailure(new Error("secret stack"), "changePasswordFirstLogin");

    assert.equal(mapped.message, "Não foi possível alterar a senha. Tente novamente.");
    assert.equal(mapped.code, "AUTH_INTERNAL_ERROR");
  });
});
