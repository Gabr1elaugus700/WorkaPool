/** Replay do mesmo evento: a unique de ProcessedEvent estoura em P2002, às vezes na causa. */
export function isEventoJaProcessado(error: unknown): boolean {
  if (codigoPrisma(error) === "P2002") return true;
  if (typeof error === "object" && error !== null && "cause" in error) {
    return codigoPrisma(error.cause) === "P2002";
  }
  return false;
}

function codigoPrisma(error: unknown): string | null {
  if (typeof error !== "object" || error === null || !("code" in error)) return null;
  return typeof error.code === "string" ? error.code : null;
}
