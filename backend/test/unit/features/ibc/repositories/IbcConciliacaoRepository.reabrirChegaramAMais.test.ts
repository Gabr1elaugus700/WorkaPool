import { describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { IbcConciliacaoRepository, ReabrirViagemComando } from "../../../../../src/features/ibc/repositories/IbcConciliacaoRepository";

describe("IbcConciliacaoRepository.reabrirViagem cards de Chegaram a mais", () => {
  it("apaga card sem resolução e o ponto de Abertura ou Venda, e não apaga cadastro novo", async () => {
    const deleteMany = mock.fn(async () => ({ count: 1 }));
    const tx = {
      expedicaoIbc: { updateMany: async () => ({ count: 1 }) },
      entradaChegaramAMais: { deleteMany },
    };
    const prisma = {
      $transaction: async (run: (client: typeof tx) => Promise<void>) => run(tx),
    };
    const repo = new IbcConciliacaoRepository(prisma as unknown as PrismaClient);
    const cmd: ReabrirViagemComando = {
      expedicaoId: "exp-1",
      entradaIds: [],
      efeitos: [],
      stageIds: [],
      saldoIds: [],
      avisoIds: [],
      outboxIds: [],
      entradaChegaramAMaisIds: ["card-aberto", "card-resolvido"],
    };

    await repo.reabrirViagem(cmd);

    assert.equal(deleteMany.mock.callCount(), 1);
    assert.deepEqual(deleteMany.mock.calls[0]?.arguments[0], {
      where: {
        id: { in: ["card-aberto", "card-resolvido"] },
        expedicaoIbcId: "exp-1",
        OR: [
          { resolucao: null },
          { resolucao: { in: ["ABERTURA", "VENDA"] } },
        ],
      },
    });
  });
});
