/** Rotas de Vistoria não expõem o momento do checklist de IBC. */
export function semMomentosDeChecklist(body: unknown): unknown {
  if (Array.isArray(body)) return body.map((item) => semMomentosDeChecklist(item));
  if (body !== null && typeof body === "object") {
    const record = { ...(body as Record<string, unknown>) };
    delete record.momentos;
    return record;
  }
  return body;
}
