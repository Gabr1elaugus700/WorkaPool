import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Role } from "@prisma/client";
import { agregarSaldoIbc } from "../../../../../src/features/ibc/services/agregarSaldoIbc";
import { planejarLancamentoManualSaldoIbc } from "../../../../../src/features/ibc/services/planejarLancamentoManualSaldoIbc";
import { ListarSaldoIbcUseCase } from "../../../../../src/features/ibc/useCases/ListarSaldoIbc.use-case";
import { RegistrarLancamentoManualSaldoIbcUseCase } from "../../../../../src/features/ibc/useCases/RegistrarLancamentoManualSaldoIbc.use-case";
import type { IIbcSaldoRepository } from "../../../../../src/features/ibc/repositories/IbcSaldoRepository";
import type { LancamentoSaldoIbc, NovoLancamentoSaldoIbc } from "../../../../../src/features/ibc/types/saldoIbc.types";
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

function repoDe(iniciais: LancamentoSaldoIbc[]) {
  const gravados: NovoLancamentoSaldoIbc[] = [];
  const saldos: IIbcSaldoRepository = {
    listar: async () => iniciais,
    gravar: async () => undefined,
    aplicar: async (planejar) => {
      gravados.push(planejar(iniciais));
    },
  };
  return { saldos, gravados };
}

const hasCode = (code: string) => (error: unknown) => {
  assert.ok(error instanceof AppError);
  assert.equal(error.code, code);
  return true;
};

describe("agregarSaldoIbc", () => {
  it("soma por vendedor e por cliente e tira da lista a dívida já creditada", () => {
    const vendedores = agregarSaldoIbc([
      linha(),
      linha({ id: "l2", ibcId: "22222222-2222-2222-2222-222222222222", identificador: "H2", quantidade: 1 }),
      linha({
        id: "l3",
        tipo: "CREDITO_RETORNO",
        quantidade: -1,
        ibcId: "22222222-2222-2222-2222-222222222222",
        motivo: "voltou",
      }),
      linha({ id: "l4", tipo: "AJUSTE", quantidade: 2, codRep: null, codCli: "D", cliente: "Delta", ibcId: null, expedicaoIbcId: null }),
    ]);
    assert.equal(vendedores[0]?.codRep, 15);
    assert.equal(vendedores[0]?.saldo, 1);
    assert.equal(vendedores[0]?.clientes[0]?.saldo, 1);
    assert.deepEqual(
      vendedores[0]?.clientes[0]?.dividasEmAberto.map((item) => item.identificador),
      ["H1"],
    );
    assert.equal(vendedores[1]?.codRep, null);
    assert.equal(vendedores[1]?.saldo, 2);
  });
});

describe("planejarLancamentoManualSaldoIbc", () => {
  it("recusa crédito duplicado, abatimento acima do saldo e ajuste sem quantidade", () => {
    const divida = linha();
    const credito = planejarLancamentoManualSaldoIbc({
      pedido: { tipo: "CREDITO_RETORNO", ibcId: divida.ibcId!, motivo: "  retornou no pátio  " },
      actorId: "gerente-1",
      existentes: [divida],
    });
    assert.equal(credito.quantidade, -1);
    assert.equal(credito.motivo, "retornou no pátio");
    assert.equal(credito.actorId, "gerente-1");
    assert.equal(credito.codRep, 15);

    assert.throws(
      () => planejarLancamentoManualSaldoIbc({
        pedido: { tipo: "CREDITO_RETORNO", ibcId: divida.ibcId!, motivo: "de novo" },
        actorId: "gerente-1",
        existentes: [divida, { ...credito, id: "c1", createdAt: quando }],
      }),
      hasCode("IBC_SALDO_CREDITO_DUPLICADO"),
    );
    assert.throws(
      () => planejarLancamentoManualSaldoIbc({
        pedido: { tipo: "CREDITO_RETORNO", ibcId: "33333333-3333-3333-3333-333333333333", motivo: "não saiu" },
        actorId: "gerente-1",
        existentes: [divida],
      }),
      hasCode("IBC_SALDO_CREDITO_SEM_DIVIDA"),
    );
    assert.throws(
      () => planejarLancamentoManualSaldoIbc({
        pedido: { tipo: "ABATIMENTO", codRep: 15, codCli: "C", quantidade: 2, motivo: "perdão" },
        actorId: "almox-1",
        existentes: [divida],
      }),
      hasCode("IBC_SALDO_ABATIMENTO_ACIMA"),
    );
    const abatimento = planejarLancamentoManualSaldoIbc({
      pedido: { tipo: "ABATIMENTO", codRep: 15, codCli: "C", quantidade: 1, motivo: "perdão" },
      actorId: "almox-1",
      existentes: [divida],
    });
    assert.equal(abatimento.quantidade, -1);
    assert.equal(abatimento.ibcId, null);
    assert.equal(abatimento.actorId, "almox-1");
    const aposAbatimento = planejarLancamentoManualSaldoIbc({
      pedido: { tipo: "CREDITO_RETORNO", ibcId: divida.ibcId!, motivo: "voltou depois do abatimento" },
      actorId: "almox-1",
      existentes: [divida, { ...abatimento, id: "ab1", createdAt: quando }],
    });
    assert.equal(aposAbatimento.quantidade, -1);
    assert.equal(aposAbatimento.tipo, "CREDITO_RETORNO");
    assert.throws(
      () => planejarLancamentoManualSaldoIbc({
        pedido: { tipo: "AJUSTE", codRep: 15, quantidade: 0, motivo: "x" },
        actorId: "admin-1",
        existentes: [],
      }),
      hasCode("IBC_SALDO_QUANTIDADE_INVALIDA"),
    );
    assert.throws(
      () => planejarLancamentoManualSaldoIbc({
        pedido: { tipo: "AJUSTE", codRep: 15, quantidade: -1, motivo: "   " },
        actorId: "admin-1",
        existentes: [],
      }),
      hasCode("IBC_SALDO_MOTIVO_OBRIGATORIO"),
    );
  });
});

describe("saldo de IBC", () => {
  it("VENDAS vê só o próprio codRep e o 999 não é curinga", async () => {
    const { saldos } = repoDe([
      linha(),
      linha({ id: "outro", codRep: 999, codCli: "Z", cliente: "Zeta" }),
      linha({ id: "sem", codRep: null, codCli: "S", cliente: "Sem" }),
    ]);
    const vendas = await new ListarSaldoIbcUseCase(saldos).execute({ role: Role.VENDAS, codRep: 15 });
    assert.deepEqual(vendas.map((item) => item.codRep), [15]);
    const representante = await new ListarSaldoIbcUseCase(saldos).execute({ role: Role.VENDAS, codRep: 999 });
    assert.deepEqual(representante.map((item) => item.codRep), [999]);
    const vazio = await new ListarSaldoIbcUseCase(saldos).execute({ role: Role.VENDAS, codRep: 0 });
    assert.deepEqual(vazio, []);
    const todos = await new ListarSaldoIbcUseCase(saldos).execute({ role: Role.ALMOX, codRep: undefined });
    assert.deepEqual(todos.map((item) => item.codRep), [15, 999, null]);
  });

  it("recusa ajuste fora de ADMIN, ALMOX e GERENTE_DPTO e persiste a auditoria", async () => {
    const { saldos, gravados } = repoDe([linha()]);
    await assert.rejects(
      () => new RegistrarLancamentoManualSaldoIbcUseCase(saldos).execute({
        role: Role.VENDAS,
        actorId: "vendas-1",
        pedido: { tipo: "AJUSTE", codRep: 15, quantidade: -1, motivo: "não pode" },
      }),
      hasCode("IBC_SALDO_FORBIDDEN"),
    );
    await assert.rejects(
      () => new RegistrarLancamentoManualSaldoIbcUseCase(saldos).execute({
        role: Role.LOGISTICA,
        actorId: "log-1",
        pedido: { tipo: "ABATIMENTO", codRep: 15, codCli: "C", quantidade: 1, motivo: "não pode" },
      }),
      hasCode("IBC_SALDO_FORBIDDEN"),
    );
    await new RegistrarLancamentoManualSaldoIbcUseCase(saldos).execute({
      role: Role.GERENTE_DPTO,
      actorId: "gerente-1",
      pedido: { tipo: "AJUSTE", codRep: 15, quantidade: -1, motivo: "inventário" },
    });
    assert.equal(gravados[0]?.actorId, "gerente-1");
    assert.equal(gravados[0]?.motivo, "inventário");
    assert.equal(gravados[0]?.quantidade, -1);
  });
});
