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

  private saldo(): IIbcSaldoRepository {
    this.saldos ??= criarSaldoPadrao();
    return this.saldos;
  }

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
    const plano = planejarFechamentoViagem({
      now,
      alocacoes,
      pedidos: pedidosIbc,
      marcas,
      confirmacoes: input.confirmacoes,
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
    const lancamentos = montarLancamentosDividaDaVolta({
      ficaram: plano.ficaram,
      codRepDe: (numPed) => resolverCodRepPedidoFechado(pedidosFechados, numPed),
      expedicaoIbcId: expedicao.id,
      codCar: carga.codCar,
      actorId: input.actorId,
    });
    await this.conciliacoes.fecharViagem(
      {
        expedicaoId: expedicao.id,
        actorId: input.actorId,
        now,
        codCar: carga.codCar,
        efeitos: plano.efeitos,
        ficaram: plano.ficaram,
        stages: plano.stages,
      },
      async (tx) => {
        for (const entrada of plano.entradas) {
          await this.abrirEntrada.execute({
            actorRole: input.actorRole,
            actorId: input.actorId,
            ibcId: entrada.ibcId,
            origem: entrada.origem,
          }, tx);
        }
        if (lancamentos.length > 0) await this.saldo().gravar(tx, lancamentos);
      },
    );
    return { codCar: carga.codCar, expedicaoIbcId: expedicao.id, viagemFechadaEm: now };
  }
}

function criarSaldoPadrao(): IIbcSaldoRepository {
  // Lazy-load para os testes de venda/retorno não abrirem Prisma.
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const modulo = require("../repositories/IbcSaldoRepository") as {
    IbcSaldoRepository: new () => IIbcSaldoRepository;
  };
  return new modulo.IbcSaldoRepository();
}
