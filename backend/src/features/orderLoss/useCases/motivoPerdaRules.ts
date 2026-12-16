import { AppError } from "../../../utils/AppError";
import type { MotivoPerda } from "../repositories/MotivoPerdaRepository";

export type MotivoPerdaActor = {
  role: string;
};

const GESTORES = new Set(["ADMIN", "GERENTE_DPTO"]);

export function podeVerMotivosInativos(role: string): boolean {
  return GESTORES.has(role);
}

export function assertPodeGerenciarMotivoPerda(actor: MotivoPerdaActor): void {
  if (!GESTORES.has(actor.role)) {
    throw new AppError({
      message: "Acesso negado",
      statusCode: 403,
      code: "MOTIVO_PERDA_FORBIDDEN",
    });
  }
}

export function nomeObrigatorio(nome: string): string {
  const trimmed = nome.trim();
  if (!trimmed) {
    throw new AppError({
      message: "Informe o nome do motivo",
      statusCode: 400,
      code: "MOTIVO_PERDA_NOME_OBRIGATORIO",
    });
  }
  return trimmed;
}

export function nomeKey(nome: string): string {
  return nome.trim().toLocaleLowerCase("pt-BR");
}

export function findNomeDuplicado(
  rows: readonly MotivoPerda[],
  nome: string,
  exceptId?: string,
): MotivoPerda | undefined {
  const key = nomeKey(nome);
  return rows.find((row) => nomeKey(row.nome) === key && row.id !== exceptId);
}

export function nomeDuplicado(): AppError {
  return new AppError({
    message: "Já existe um motivo com esse nome",
    statusCode: 409,
    code: "MOTIVO_PERDA_NOME_DUPLICADO",
  });
}

export function motivoNaoEncontrado(): AppError {
  return new AppError({
    message: "Motivo de perda não encontrado",
    statusCode: 404,
    code: "MOTIVO_PERDA_NAO_ENCONTRADO",
  });
}
