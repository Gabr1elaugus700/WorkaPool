import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import {
  CancelarInspecaoEntradaComando,
  IbcConciliacaoRepository,
} from "../../../../../src/features/ibc/repositories/IbcConciliacaoRepository";

describe("IbcConciliacaoRepository.cancelarInspecaoEntrada", () => {
  it("desfaz inspeção e entrada sem reabrir a viagem e sem apagar saldo", async () => {
    const chamadas: string[] = [];
    let desvinculo: unknown;
    let inspecoes: unknown;
    let entradas: unknown;
    let custodia: unknown;
    const tx = {
      $queryRaw: async () => {
        chamadas.push("trava");
        return [{ id: "exp-1" }];
      },
      expedicaoIbc: {
        updateMany: async () => {
          chamadas.push("reabre");
          return { count: 1 };
        },
      },
      entradaChegaramAMais: {
        updateMany: async (args: unknown) => {
          chamadas.push("desvincula");
          desvinculo = args;
          return { count: 1 };
        },
        deleteMany: async () => {
          chamadas.push("apaga-card");
          return { count: 1 };
        },
      },
      ibcInspecao: {
        deleteMany: async (args: unknown) => {
          chamadas.push("inspecao");
          inspecoes = args;
          return { count: 1 };
        },
      },
      entradaPatioIbc: {
        deleteMany: async (args: unknown) => {
          chamadas.push("entrada");
          entradas = args;
          return { count: 1 };
        },
      },
      ibc: {
        updateMany: async (args: unknown) => {
          chamadas.push("custodia");
          custodia = args;
          return { count: 1 };
        },
      },
      ibcSaldoLancamento: {
        deleteMany: async () => {
          chamadas.push("saldo");
          return { count: 1 };
        },
      },
    };
    const prisma = {
      $transaction: async (run: (client: typeof tx) => Promise<void>) => run(tx),
    };
    const repo = new IbcConciliacaoRepository(prisma as unknown as PrismaClient);
    const cmd: CancelarInspecaoEntradaComando = {
      expedicaoId: "exp-1",
      entradaIds: ["entrada-1"],
      ibcIdsDevolverEntrada: ["ibc-1"],
    };

    await repo.cancelarInspecaoEntrada(cmd);

    assert.deepEqual(chamadas, ["trava", "desvincula", "inspecao", "entrada", "custodia"]);
    assert.deepEqual(desvinculo, {
      where: { expedicaoIbcId: "exp-1", entradaPatioIbcId: { in: ["entrada-1"] } },
      data: { entradaPatioIbcId: null },
    });
    assert.deepEqual(inspecoes, { where: { entradaPatioId: { in: ["entrada-1"] } } });
    assert.deepEqual(entradas, { where: { id: { in: ["entrada-1"] } } });
    assert.deepEqual(custodia, {
      where: { id: { in: ["ibc-1"] }, custodia: "PATIO" },
      data: { custodia: "ENTRADA" },
    });
  });
});
