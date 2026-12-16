export type MotivoPerda = {
  id: string;
  nome: string;
  ativo: boolean;
};

export class MotivoPerdaNomeDuplicadoError extends Error {
  constructor() {
    super("MOTIVO_PERDA_NOME_DUPLICADO");
    this.name = "MotivoPerdaNomeDuplicadoError";
  }
}

export interface MotivoPerdaRepository {
  list(): Promise<MotivoPerda[]>;
  findById(id: string): Promise<MotivoPerda | null>;
  insert(input: { nome: string; ativo: boolean }): Promise<MotivoPerda>;
  save(motivo: MotivoPerda): Promise<MotivoPerda>;
  remove(id: string): Promise<void>;
}
