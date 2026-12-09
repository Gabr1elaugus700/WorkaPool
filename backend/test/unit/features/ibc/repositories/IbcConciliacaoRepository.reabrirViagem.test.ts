import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { IbcConciliacaoRepository } from "../../../../../src/features/ibc/repositories/IbcConciliacaoRepository";

describe("IbcConciliacaoRepository.reabrirViagem", () => {
  it("apaga card de Chegaram a mais só quando a resolução ainda é nula", async () => {
    const deletes: Array<{ where: { id: { in: string[] }; expedicaoIbcId: string; resolucao: null } }> = [];
    const tx = {
      expedicaoIbc: { updateMany: async () => ({ count: 1 }) },
      entradaChegaramAMais: {
        deleteMany: async (args: { where: { id: { in: string[] }; expedicaoIbcId: string; resolucao: null } }) => {
          deletes.push(args);
          return { count: 1 };
        },
      },
    };
    const prisma = {
      $transaction: async (run: (client: typeof tx) => Promise<void>) => run(tx),
    };
    await new IbcConciliacaoRepository(prisma as unknown as PrismaClient).reabrirViagem({
      expedicaoId: "exp-1",
      entradaIds: [],
      efeitos: [],
      stageIds: [],
      saldoIds: [],
      avisoIds: [],
      outboxIds: [],
      entradaChegaramAMaisIds: ["card-1", "card-2"],
    });
    assert.deepEqual(deletes, [{
      where: {
        id: { in: ["card-1", "card-2"] },
        expedicaoIbcId: "exp-1",
        resolucao: null,
      },
    }]);
  });
});
