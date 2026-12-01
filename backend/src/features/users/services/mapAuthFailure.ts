import { Prisma } from "@prisma/client";
import { AppError } from "../../../utils/AppError";

const DATABASE_UNAVAILABLE_CODES = ["P1000", "P1001", "P1017"] as const;

export type AuthFailureSource = "login" | "changePasswordFirstLogin";

function errorName(err: unknown): string {
  if (typeof err !== "object" || err === null) return "";
  return err.constructor.name;
}

function errorCode(err: unknown): string | undefined {
  if (typeof err !== "object" || err === null || !("code" in err)) return undefined;
  return typeof err.code === "string" ? err.code : undefined;
}

function isDatabaseUnavailable(err: unknown): boolean {
  const name = errorName(err);
  const code = errorCode(err);
  const message = err instanceof Error ? err.message : "";

  const initializationError =
    err instanceof Prisma.PrismaClientInitializationError ||
    name === "PrismaClientInitializationError";

  const knownRequestError =
    err instanceof Prisma.PrismaClientKnownRequestError ||
    name === "PrismaClientKnownRequestError";

  if (initializationError) return true;
  if (
    knownRequestError &&
    code !== undefined &&
    DATABASE_UNAVAILABLE_CODES.some((unavailable) => unavailable === code)
  ) {
    return true;
  }

  return message.includes("Can't reach database server");
}

function unavailableError(source: AuthFailureSource): AppError {
  return new AppError({
    message: "Serviço temporariamente indisponível.",
    statusCode: 503,
    code: "AUTH_SERVICE_UNAVAILABLE",
    details: { source },
  });
}

function unexpectedError(source: AuthFailureSource): AppError {
  const message =
    source === "login"
      ? "Não foi possível entrar. Tente novamente."
      : "Não foi possível alterar a senha. Tente novamente.";

  return new AppError({
    message,
    statusCode: 500,
    code: "AUTH_INTERNAL_ERROR",
    details: { source },
  });
}

export function mapAuthFailure(err: unknown, source: AuthFailureSource): AppError {
  if (err instanceof AppError) return err;
  if (isDatabaseUnavailable(err)) return unavailableError(source);

  console.error("[auth] falha inesperada", { source, err });
  return unexpectedError(source);
}
