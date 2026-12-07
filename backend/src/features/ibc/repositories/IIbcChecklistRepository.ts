import {
  IbcChecklistElegibilidade,
  IbcChecklistMomento,
  IbcChecklistRecord,
  IbcChecklistSummary,
} from "../types/IbcChecklist.types";

export type CreateIbcChecklistData = {
  nome: string;
  notaMinimaCritico: number | null;
  mediaMinima: number | null;
  itensIds: string[];
  momentos: IbcChecklistMomento[];
};

export type UpdateIbcChecklistData = {
  nome?: string;
  notaMinimaCritico?: number | null;
  mediaMinima?: number | null;
  ativo?: boolean;
  itensIds?: string[];
  momentos?: IbcChecklistMomento[];
};

export interface IIbcChecklistRepository {
  list(): Promise<IbcChecklistSummary[]>;
  findById(id: string): Promise<IbcChecklistRecord | null>;
  /** Busca qualquer `ChecklistModelo`, inclusive VISTORIA. */
  findElegibilidade(id: string): Promise<IbcChecklistElegibilidade | null>;
  create(data: CreateIbcChecklistData): Promise<IbcChecklistRecord>;
  updateById(id: string, data: UpdateIbcChecklistData): Promise<IbcChecklistRecord>;
}
