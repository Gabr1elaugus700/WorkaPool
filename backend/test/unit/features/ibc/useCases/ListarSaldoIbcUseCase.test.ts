import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Role } from "@prisma/client";
import { agregarSaldoIbc } from "../../../../../src/features/ibc/services/agregarSaldoIbc";
import { ListarSaldoIbcUseCase } from "../../../../../src/features/ibc/useCases/ListarSaldoIbc.use-case";
import type { IIbcSaldoRepository } from "../../../../../src/features/ibc/repositories/IbcSaldoRepository";
import type { LancamentoSaldoIbc } from "../../../../../src/features/ibc/types/saldoIbc.types";
import { AppError } from "../../../../../src/utils/AppError";

const quando = new Date("2026-11-30T12:00:00.000Z");

function linha(over: Partial<LancamentoSaldoIbc> = {}): LancamentoSaldoIbc {
  return {
    id: "l1",
    tipo: "DIVIDA",
    quantidade: 1,
    codRep: 15,
    codCli: "C",
    cliente: "Gama",
    numPed: "20",
    ibcId: "11111111-1111-1111-1111-111111111111",
    identificador: "H1",
    expedicaoIbcId: "exp-1",
    codCar: 202,
    motivo: null,
    actorId: "almox-1",
    createdAt: quando,
    ...over,
  };
}

describe("agregarSaldoIbc", () => {
  it("soma por vendedor e por cliente e tira da lista a dívida já creditada", () => {
    const vendedores = agregarSaldoIbc([
      linha(),
      linha({ id: "l2", ibcId: "22222222-2222-2222-2222-222222222222", identificador: "H2" }),
      linha({
        id: "l3",
        tipo: "CREDITO_RETORNO",
        quantidade: -1,
        ibcId: "22222222-2222-2222-2222-222222222222",
        motivo: "voltou",
      }),
    ]);
    assert.equal(vendedores[0]?.saldo, 1);
    assert.deepEqual(vendedores[0]?.clientes[0]?.dividasEmAberto.map((item) => item.identificador), ["H1"]);
  });
});

describe("ListarSaldoIbc", () => {
  it("VENDAS vê só o próprio codRep e o 999 não é curinga", async () => {
    const saldos = {
      listar: async () => [
        linha(),
        linha({ id: "outro", codRep: 999, codCli: "Z", cliente: "Zeta" }),
        linha({ id: "sem", codRep: null, codCli: "S", cliente: "Sem" }),
      ],
      gravar: async () => undefined,
    } as IIbcSaldoRepository;
    const vendas = await new ListarSaldoIbcUseCase(saldos).execute({ role: Role.VENDAS, codRep: 15 });
    assert.deepEqual(vendas.map((item) => item.codRep), [15]);
    const representante = await new ListarSaldoIbcUseCase(saldos).execute({ role: Role.VENDAS, codRep: 999 });
    assert.deepEqual(representante.map((item) => item.codRep), [999]);
    const vazio = await new ListarSaldoIbcUseCase(saldos).execute({ role: Role.VENDAS, codRep: 0 });
    assert.deepEqual(vazio, []);
    await assert.rejects(
      () => new ListarSaldoIbcUseCase(saldos).execute({ role: Role.USER, codRep: undefined }),
      (error: unknown) => error instanceof AppError && error.code === "IBC_SALDO_FORBIDDEN",
    );
  });
});
