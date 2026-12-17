import {
  toAlertaPedidoAberturaDto,
  type AlertaPedidoAberturaDto,
} from "../mappers/alertaPedidoAbertura.mapper";
import type { AlertaPedidoAberturaRepository } from "../repositories/AlertaPedidoAberturaRepository";

type Portas = Pick<AlertaPedidoAberturaRepository, "listarDoUsuario">;

export class ListarAlertasPedidoAberturaUseCase {
  constructor(private readonly alertas: Portas) {}

  async execute(input: { userId: string }): Promise<{ alertas: AlertaPedidoAberturaDto[] }> {
    const rows = await this.alertas.listarDoUsuario(input.userId);
    const ordenados = [...rows].sort((a, b) => {
      const porFechamento = b.fechadaEm.getTime() - a.fechadaEm.getTime();
      if (porFechamento !== 0) return porFechamento;
      if (a.codCar !== b.codCar) return b.codCar - a.codCar;
      return a.codCli.localeCompare(b.codCli, "pt-BR");
    });
    return { alertas: ordenados.map(toAlertaPedidoAberturaDto) };
  }
}
