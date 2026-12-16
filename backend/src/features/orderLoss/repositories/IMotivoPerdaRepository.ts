import { MotivoPerda } from "../entities/MotivoPerda";

export interface IMotivoPerdaRepository {
  list(somenteAtivos: boolean): Promise<MotivoPerda[]>;
  findById(id: string): Promise<MotivoPerda | null>;
  findByNome(nome: string): Promise<MotivoPerda | null>;
  countJustificativas(id: string): Promise<number>;
  nextOrdem(): Promise<number>;
  create(motivo: MotivoPerda): Promise<void>;
  update(motivo: MotivoPerda): Promise<void>;
  delete(id: string): Promise<void>;
}
