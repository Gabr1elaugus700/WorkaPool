import { AppError } from "../../../utils/AppError";
import type { AlertaPedidoAberturaRepository } from "../repositories/AlertaPedidoAberturaRepository";

type Portas = Pick<AlertaPedidoAberturaRepository, "dispensar">;

export class DispensarAlertaPedidoAberturaUseCase {
  constructor(private readonly alertas: Portas) {}

  async execute(input: {
    alertaId: string;
    userId: string;
  }): Promise<{ id: string; dispensadoEm: string }> {
    const copia = await this.alertas.dispensar(input.alertaId, input.userId, new Date());
    if (!copia) {
      throw new AppError({
        message: "Alerta não encontrado",
        statusCode: 404,
        code: "IBC_ALERTA_PEDIDO_ABERTURA_NAO_ENCONTRADO",
      });
    }
    return { id: input.alertaId, dispensadoEm: copia.dispensadoEm.toISOString() };
  }
}
