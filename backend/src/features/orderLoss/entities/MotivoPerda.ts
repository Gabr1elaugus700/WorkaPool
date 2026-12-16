import { v4 as uuid } from "uuid";

export interface MotivoPerdaProps {
  id?: string;
  nome: string;
  ativo?: boolean;
  ordem: number;
  createdAt?: Date;
  updatedAt?: Date;
}

export class MotivoPerda {
  public readonly id: string;
  public nome: string;
  public ativo: boolean;
  public ordem: number;
  public readonly createdAt: Date;
  public updatedAt: Date;

  constructor({
    id,
    nome,
    ativo = true,
    ordem,
    createdAt = new Date(),
    updatedAt = new Date(),
  }: MotivoPerdaProps) {
    this.id = id || uuid();
    this.nome = nome;
    this.ativo = ativo;
    this.ordem = ordem;
    this.createdAt = createdAt;
    this.updatedAt = updatedAt;
  }
}
