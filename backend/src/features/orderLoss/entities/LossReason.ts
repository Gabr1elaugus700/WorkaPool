import { v4 as uuid } from "uuid";

export interface LossReasonProps {
  id?: string;
  orderId: string;
  motivoId: string;
  nome: string;
  description: string;
  submittedBy: string;
  submittedAt?: Date;
}

export class LossReason {
  public readonly id: string;
  public readonly orderId: string;
  public motivoId: string;
  public nome: string;
  public description: string;
  public submittedBy: string;
  public readonly submittedAt: Date;

  constructor({
    id,
    orderId,
    motivoId,
    nome,
    description,
    submittedBy,
    submittedAt = new Date(),
  }: LossReasonProps) {
    this.id = id || uuid();
    this.orderId = orderId;
    this.motivoId = motivoId;
    this.nome = nome;
    this.description = description;
    this.submittedBy = submittedBy;
    this.submittedAt = submittedAt;
  }
}
