import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { IbcConciliacaoRepository } from "../../../../../src/features/ibc/repositories/IbcConciliacaoRepository";

describe("IbcConciliacaoRepository.carregarParaReabrir Chegaram a mais", () => {
  it("traz a entrada ligada ao card e a inspeção, e deixa de fora a que não é deste fechamento", async () => {
    const fechada = new Date("2026-12-01T18:40:00.000Z");
    const prisma = {
      expedicaoIbc: {
        findUnique: async () => ({
          viagemFechadaEm: fechada,
          chegaramAMais: 1,
          conciliacoes: [],
          chegaramAMaisLinhas: [],
          entradasChegaramAMais: [{
            id: "card-1",
            ibcId: "ibc-1",
            resolucao: "ABERTURA",
            entradaPatioIbcId: "ent-1",
          }],
          trocaStages: [],
          avisosRepresentante: [],
        }),
      },
      ibc: {
        findMany: async () => [{
          id: "ibc-1",
          dataLimite: null,
          motivoInaptidao: null,
          custodia: "PATIO",
          motivoBaixa: null,
          trocaEntradaId: null,
        }],
      },
      alocacaoIbc: { findMany: async () => [] },
      entradaPatioIbc: {
        findMany: async () => [
          { id: "ent-1", ibcId: "ibc-1", status: "CONCLUIDA", origem: "CHEGARAM_A_MAIS", abertoEm: fechada },
          { id: "ent-solta", ibcId: "ibc-1", status: "PENDENTE", origem: "CHEGARAM_A_MAIS", abertoEm: fechada },
        ],
      },
      ibcInspecao: {
        findMany: async () => [{ id: "insp-1", entradaPatioId: "ent-1" }],
      },
      ibcSaldoLancamento: { findMany: async () => [] },
      outboxEvent: { findMany: async () => [] },
    };
    const foto = await new IbcConciliacaoRepository(prisma as unknown as PrismaClient).carregarParaReabrir("exp-1");

    assert.deepEqual(foto.entradas.map((entrada) => entrada.id), ["ent-1"]);
    assert.equal(foto.entradas[0]?.origem, "CHEGARAM_A_MAIS");
    assert.deepEqual(foto.inspecoes, [{ id: "insp-1", entradaPatioId: "ent-1" }]);
    assert.equal(foto.entradasChegaramAMais[0]?.entradaPatioIbcId, "ent-1");
    assert.equal(foto.chegaramAMais, 1);
  });

  it("traz a alocação que o ponto de Abertura encerrou depois do fechamento", async () => {
    const fechada = new Date("2026-12-01T18:40:00.000Z");
    const prisma = {
      expedicaoIbc: {
        findUnique: async () => ({
          viagemFechadaEm: fechada,
          chegaramAMais: 1,
          conciliacoes: [],
          chegaramAMaisLinhas: [],
          entradasChegaramAMais: [{
            id: "card-1",
            ibcId: "ibc-1",
            resolucao: "ABERTURA",
            entradaPatioIbcId: "ent-1",
          }],
          trocaStages: [],
          avisosRepresentante: [],
        }),
      },
      ibc: {
        findMany: async () => [{
          id: "ibc-1",
          dataLimite: null,
          motivoInaptidao: null,
          custodia: "ENTRADA",
          motivoBaixa: null,
          trocaEntradaId: null,
        }],
      },
      alocacaoIbc: {
        findMany: async (args: { where?: { OR?: unknown[] } }) => {
          const pedidos = args.where?.OR ?? [];
          const pedeADoPonto = JSON.stringify(pedidos).includes("gt");
          return pedeADoPonto ? [{ id: "aloc-ponto", ibcId: "ibc-1" }] : [];
        },
      },
      entradaPatioIbc: { findMany: async () => [] },
      ibcInspecao: { findMany: async () => [] },
      ibcSaldoLancamento: { findMany: async () => [] },
      outboxEvent: { findMany: async () => [] },
    };
    const foto = await new IbcConciliacaoRepository(prisma as unknown as PrismaClient).carregarParaReabrir("exp-1");

    assert.equal(foto.containers[0]?.alocacaoEncerradaId, "aloc-ponto");
  });
});
