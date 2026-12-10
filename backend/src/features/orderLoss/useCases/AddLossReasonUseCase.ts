import { AppError } from "../../../utils/AppError";
import { LossReason } from "../entities/LossReason";
import { AddLossReasonDTO } from "../http/schemas/orderSchemas";
import { IMotivoPerdaRepository } from "../repositories/IMotivoPerdaRepository";
import { MotivoPerdaRepository } from "../repositories/MotivoPerdaRepository";
import { IOrdersRepository } from "../repositories/IOrdersRepository";
import { OrdersRepository } from "../repositories/OrdersRepository";

export class AddLossReasonUseCase {
  constructor(
    private readonly ordersRepository: IOrdersRepository = new OrdersRepository(),
    private readonly motivosRepository: IMotivoPerdaRepository = new MotivoPerdaRepository(),
  ) {}

  async execute(data: AddLossReasonDTO): Promise<LossReason> {
    const order = await this.ordersRepository.findById(data.orderId);
    if (!order) {
      throw new AppError({
        message: "Pedido não encontrado.",
        statusCode: 404,
        code: "PEDIDO_NAO_ENCONTRADO",
      });
    }

    const existing = await this.ordersRepository.getLossReasonByOrderId(data.orderId);
    if (existing) {
      throw new AppError({
        message: "Já existe um motivo de perda registrado para este pedido.",
        statusCode: 409,
        code: "JUSTIFICATIVA_JA_EXISTE",
      });
    }

    const motivo = await this.motivosRepository.findById(data.motivoId);
    if (!motivo) {
      throw new AppError({
        message: "Motivo de perda não encontrado.",
        statusCode: 404,
        code: "MOTIVO_PERDA_NAO_ENCONTRADO",
      });
    }
    if (!motivo.ativo) {
      throw new AppError({
        message: "Motivo de perda inativo.",
        statusCode: 400,
        code: "MOTIVO_PERDA_INATIVO",
      });
    }

    const lossReason = new LossReason({
      orderId: data.orderId,
      motivoId: motivo.id,
      nome: motivo.nome,
      description: data.description,
      submittedBy: data.submittedBy,
    });

    order.markAsLost();
    await this.ordersRepository.update(order);
    await this.ordersRepository.addLossReason(lossReason);

    return lossReason;
  }
}
