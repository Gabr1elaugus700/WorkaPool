import { Role } from "@prisma/client";
import { assertCanFecharViagemIbc } from "../permissions/assertCanFecharViagemIbc";
import { IIbcConciliacaoRepository } from "../repositories/IbcConciliacaoRepository";
import { IIbcExpedicaoRepository } from "../repositories/IIbcExpedicaoRepository";
import { AbrirEntradaPatioUseCase } from "./AbrirEntradaPatio.use-case";
import { loadCargaFotoExpedicao } from "./loadCargaFotoExpedicao";
import { assertIbcCompativelNaVolta } from "../services/assertIbcCompativelNaVolta";
import { GruposConfiguradosLookup } from "../services/carregarCompatibilidadeDePedidos";
import { planejarFechamentoViagem } from "../services/planejarFechamentoViagem";
import { montarLancamentosDividaDaVolta } from "../services/montarLancamentosDividaDaVolta";
import type { NovoLancamentoSaldoIbc } from "../types/saldoIbc.types";
import { resolverCodRepPedidoFechado } from "../services/resolverCodRepPedidoFechado";
import type { IIbcSaldoRepository } from "../repositories/IbcSaldoRepository";
import { AppError } from "../../../utils/AppError";

export type FecharViagemIbcResult = {
  codCar: number;
  expedicaoIbcId: string;
  viagemFechadaEm: Date;
};

export class FecharViagemIbcUseCase {
  constructor(
    private readonly expedicoes: IIbcExpedicaoRepository,
    private readonly conciliacoes: IIbcConciliacaoRepository,
    private readonly abrirEntrada: AbrirEntradaPatioUseCase,
    private readonly now: () => Date = () => new Date(),
    private readonly grupos?: GruposConfiguradosLookup,
    private saldos?: IIbcSaldoRepository,
  ) {}

  async execute(input: {
    codCar: number;
    actorRole: Role;
    actorId: string;
    confirmacoes?: readonly string[];
  }): Promise<FecharViagemIbcResult> {
    assertCanFecharViagemIbc(input.actorRole);
    const { carga, pedidosIbc } = await loadCargaFotoExpedicao(this.expedicoes, input.codCar);
    const expedicao = await this.conciliacoes.findPorCarga(carga.id);
    if (!expedicao) {
      throw new AppError({ message: `Carga ${input.codCar} não tem expedição IBC fechada`, statusCode: 409, code: "IBC_EXPEDICAO_AUSENTE", details: { codCar: input.codCar } });
    }
    if (expedicao.viagemFechadaEm) {
      throw new AppError({ message: "A viagem já foi fechada", statusCode: 409, code: "IBC_VIAGEM_JA_FECHADA", details: { codCar: input.codCar } });
    }
    const [alocacoes, marcas] = await Promise.all([
      this.expedicoes.listAlocacoesByCargaId(carga.id),
      this.conciliacoes.listMarcas(expedicao.id),
    ]);
    const now = this.now();
    if (!Number.isInteger(expedicao.chegaramAMais) || expedicao.chegaramAMais < 0) {
      throw new AppError({
        message: "Chegaram a mais é um inteiro maior ou igual a zero",
        statusCode: 422,
        code: "IBC_CHEGARAM_A_MAIS_INVALIDO",
        details: { codCar: input.codCar, chegaramAMais: expedicao.chegaramAMais },
      });
    }
    const idsNoCiclo = marcas.flatMap((marca) => (marca.ibcVoltouId ? [marca.ibcVoltouId] : []));
    const ibcsNoCiclo = idsNoCiclo.length > 0 ? await this.conciliacoes.listIbcsNoCiclo(idsNoCiclo) : [];
    const plano = planejarFechamentoViagem({
      now,
      alocacoes,
      pedidos: pedidosIbc,
      marcas,
      confirmacoes: input.confirmacoes,
      ibcsNoCiclo,
      expedicaoIbcId: expedicao.id,
      codCar: carga.codCar,
    });
    await assertIbcCompativelNaVolta({
      alocacoes,
      marcas,
      pedidos: pedidosIbc,
      carregarIbcs: (ids) => this.expedicoes.listCompatibilidadePorIds(ids),
      lookup: this.grupos,
    });
    const temEmprestimo = plano.ficaram.some((ficou) => ficou.modalidade === "EMPRESTIMO");
    const pedidosFechados = temEmprestimo
      ? await this.conciliacoes.listPedidosFechados(carga.id)
      : [];
    const dividas = montarLancamentosDividaDaVolta({
      ficaram: plano.ficaram,
      codRepDe: (numPed) => resolverCodRepPedidoFechado(pedidosFechados, numPed),
      expedicaoIbcId: expedicao.id,
      codCar: carga.codCar,
      actorId: input.actorId,
    });
    const lancamentos: NovoLancamentoSaldoIbc[] = [
      ...dividas,
      ...plano.abatimentos.flatMap((abatimento) => (
        abatimento.creditoRetorno ? [{ ...abatimento.creditoRetorno, actorId: input.actorId }] : []
      )),
      ...plano.creditosContainer.map((credito) => ({ ...credito, actorId: input.actorId })),
    ];
    await this.conciliacoes.fecharViagem(
      {
        expedicaoId: expedicao.id,
        actorId: input.actorId,
        now,
        codCar: carga.codCar,
        efeitos: plano.efeitos,
        ficaram: plano.ficaram,
        stages: plano.stages,
        abatimentos: plano.abatimentos,
        chegaramAMais: expedicao.chegaramAMais,
      },
      async (tx) => {
        for (const entrada of plano.entradas) {
          await this.abrirEntrada.execute({
            actorRole: input.actorRole,
            actorId: input.actorId,
            ibcId: entrada.ibcId,
            origem: entrada.origem,
            ...(entrada.aceitarCustodiaCliente ? { aceitarCustodiaCliente: true } : {}),
          }, tx);
        }
        if (lancamentos.length > 0) {
          if (!this.saldos) {
            throw new AppError({
              message: "Saldo de IBC indisponível",
              statusCode: 500,
              code: "IBC_SALDO_INDISPONIVEL",
            });
          }
          await this.saldos.gravar(tx, lancamentos);
        }
      },
    );
    return { codCar: carga.codCar, expedicaoIbcId: expedicao.id, viagemFechadaEm: now };
  }
}
