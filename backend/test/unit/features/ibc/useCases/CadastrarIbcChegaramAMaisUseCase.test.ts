import { describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import { Role } from "@prisma/client";
import { AppError } from "../../../../../src/utils/AppError";
import { CadastrarIbcChegaramAMaisUseCase } from "../../../../../src/features/ibc/useCases/CadastrarIbcChegaramAMais.use-case";
import { CreateNovoIbcData } from "../../../../../src/features/ibc/types/IbcCadastro.types";

const DATA_LIMITE = new Date("2027-06-01T00:00:00.000Z");

const hasCode = (code: string, statusCode: number) => (error: unknown) => {
  assert.ok(error instanceof AppError);
  assert.equal(error.code, code);
  assert.equal(error.statusCode, statusCode);
  return true;
};

describe("CadastrarIbcChegaramAMaisUseCase", () => {
  it("cadastra IBC novo no card sem origem, vira a entrada e não fecha abertura nem crédito", async () => {
    const createNovoIbcs = mock.fn(async (data: CreateNovoIbcData) => {
      assert.equal(data.tipoCadastro, "NOVO");
      assert.equal(data.aquisicao, undefined);
      assert.equal(data.dataLimite, DATA_LIMITE);
      assert.equal(data.prefixo, "HMS");
      assert.equal(data.custodia, "PATIO");
      return [{
        id: "ibc-novo",
        identificador: "HMS0007",
        tipoCadastro: "NOVO" as const,
        aptidao: "APTO" as const,
        motivoInaptidao: null,
        custodia: "PATIO" as const,
        dataLimite: DATA_LIMITE,
        primeiraInspecaoEm: null,
        baixadoEm: null,
        createdAt: new Date("2026-12-09T12:00:00.000Z"),
      }];
    });
    const softDelete = mock.fn(async () => undefined);
    const abrir = mock.fn(async () => ({ id: "entrada-nova" }));
    const resolver = mock.fn(async () => true);
    const useCase = new CadastrarIbcChegaramAMaisUseCase(
      {
        findCardChegaramAMais: async () => ({ id: "card-1", resolucao: null }),
        resolverCadastroNovo: resolver,
      },
      { createNovoIbcs, softDelete },
      {
        findByGrupoCodigo: async () => ({
          id: "prod-soda",
          grupoCodigo: "SODA",
          sigla: "S",
          corHex: "#111111",
          universal: false,
          emUso: false,
        }),
        findUniversal: async () => null,
      },
      { hasGrupo: async () => true },
      { execute: abrir },
    );

    const cadastrado = await useCase.execute({
      cardId: "card-1",
      actorRole: Role.ALMOX,
      actorId: "almox-1",
      dataLimite: DATA_LIMITE,
      homologado: true,
      grupoCodigo: "SODA",
    });

    assert.deepEqual(cadastrado, {
      cardId: "card-1",
      ibcId: "ibc-novo",
      identificador: "HMS0007",
      entradaPatioIbcId: "entrada-nova",
    });
    assert.equal(abrir.mock.calls[0]?.arguments[0].origem, "CHEGARAM_A_MAIS");
    assert.equal(abrir.mock.calls[0]?.arguments[0].ibcId, "ibc-novo");
    assert.deepEqual(resolver.mock.calls[0]?.arguments, ["card-1", "ibc-novo", "entrada-nova"]);
    assert.equal(softDelete.mock.callCount(), 0);
    assert.equal(createNovoIbcs.mock.callCount(), 1);
  });

  it("recusa card ausente ou já resolvido sem nascer IBC", async () => {
    const createNovoIbcs = mock.fn(async () => []);
    const ausente = new CadastrarIbcChegaramAMaisUseCase(
      { findCardChegaramAMais: async () => null, resolverCadastroNovo: async () => true },
      { createNovoIbcs, softDelete: async () => undefined },
      { findByGrupoCodigo: async () => null, findUniversal: async () => null },
      { hasGrupo: async () => false },
      { execute: async () => ({ id: "entrada" }) },
    );
    await assert.rejects(
      () => ausente.execute({
        cardId: "card-ausente",
        actorRole: Role.ADMIN,
        actorId: "almox-1",
        dataLimite: DATA_LIMITE,
        homologado: false,
      }),
      hasCode("IBC_CHEGARAM_A_MAIS_NAO_ENCONTRADO", 404),
    );

    const resolvido = new CadastrarIbcChegaramAMaisUseCase(
      {
        findCardChegaramAMais: async () => ({ id: "card-1", resolucao: "CADASTRO_NOVO" }),
        resolverCadastroNovo: async () => true,
      },
      { createNovoIbcs, softDelete: async () => undefined },
      { findByGrupoCodigo: async () => null, findUniversal: async () => null },
      { hasGrupo: async () => false },
      { execute: async () => ({ id: "entrada" }) },
    );
    await assert.rejects(
      () => resolvido.execute({
        cardId: "card-1",
        actorRole: Role.ALMOX,
        actorId: "almox-1",
        dataLimite: DATA_LIMITE,
        homologado: false,
      }),
      hasCode("IBC_CHEGARAM_A_MAIS_JA_RESOLVIDO", 409),
    );
    assert.equal(createNovoIbcs.mock.callCount(), 0);
  });

  it("recusa quem não opera a entrada e não grava o cadastro", async () => {
    const createNovoIbcs = mock.fn(async () => []);
    const useCase = new CadastrarIbcChegaramAMaisUseCase(
      { findCardChegaramAMais: async () => ({ id: "card-1", resolucao: null }), resolverCadastroNovo: async () => true },
      { createNovoIbcs, softDelete: async () => undefined },
      { findByGrupoCodigo: async () => null, findUniversal: async () => null },
      { hasGrupo: async () => false },
      { execute: async () => ({ id: "entrada" }) },
    );
    await assert.rejects(
      () => useCase.execute({
        cardId: "card-1",
        actorRole: Role.GERENTE_DPTO,
        actorId: "gerente-1",
        dataLimite: DATA_LIMITE,
        homologado: true,
        grupoCodigo: "SODA",
      }),
      hasCode("IBC_ENTRADA_FORBIDDEN", 403),
    );
    assert.equal(createNovoIbcs.mock.callCount(), 0);
  });

  it("desfaz o IBC novo quando outro cadastro já resolveu o card", async () => {
    const softDelete = mock.fn(async () => undefined);
    const useCase = new CadastrarIbcChegaramAMaisUseCase(
      {
        findCardChegaramAMais: async () => ({ id: "card-1", resolucao: null }),
        resolverCadastroNovo: async () => false,
      },
      {
        createNovoIbcs: async () => [{
          id: "ibc-novo",
          identificador: "NH0001",
          tipoCadastro: "NOVO",
          aptidao: "APTO",
          motivoInaptidao: null,
          custodia: "PATIO",
          dataLimite: DATA_LIMITE,
          primeiraInspecaoEm: null,
          baixadoEm: null,
          createdAt: new Date("2026-12-09T12:00:00.000Z"),
        }],
        softDelete,
      },
      {
        findByGrupoCodigo: async () => null,
        findUniversal: async () => ({
          id: "prod-u",
          grupoCodigo: null,
          sigla: null,
          corHex: "#222222",
          universal: true,
          emUso: false,
        }),
      },
      { hasGrupo: async () => false },
      { execute: async () => ({ id: "entrada-nova" }) },
    );
    await assert.rejects(
      () => useCase.execute({
        cardId: "card-1",
        actorRole: Role.ALMOX,
        actorId: "almox-1",
        dataLimite: DATA_LIMITE,
        homologado: false,
      }),
      hasCode("IBC_CHEGARAM_A_MAIS_JA_RESOLVIDO", 409),
    );
    assert.deepEqual(softDelete.mock.calls[0]?.arguments, ["ibc-novo"]);
  });

  it("desfaz o IBC novo quando a entrada não abre", async () => {
    const softDelete = mock.fn(async () => undefined);
    const resolver = mock.fn(async () => true);
    const useCase = new CadastrarIbcChegaramAMaisUseCase(
      {
        findCardChegaramAMais: async () => ({ id: "card-1", resolucao: null }),
        resolverCadastroNovo: resolver,
      },
      {
        createNovoIbcs: async () => [{
          id: "ibc-novo",
          identificador: "HMS0007",
          tipoCadastro: "NOVO",
          aptidao: "APTO",
          motivoInaptidao: null,
          custodia: "PATIO",
          dataLimite: DATA_LIMITE,
          primeiraInspecaoEm: null,
          baixadoEm: null,
          createdAt: new Date("2026-12-09T12:00:00.000Z"),
        }],
        softDelete,
      },
      {
        findByGrupoCodigo: async () => ({
          id: "prod-soda",
          grupoCodigo: "SODA",
          sigla: "S",
          corHex: "#111111",
          universal: false,
          emUso: false,
        }),
        findUniversal: async () => null,
      },
      { hasGrupo: async () => true },
      { execute: async () => { throw new AppError({ message: "entrada falhou", statusCode: 409, code: "IBC_ENTRADA_JA_ABERTA" }); } },
    );
    await assert.rejects(
      () => useCase.execute({
        cardId: "card-1",
        actorRole: Role.ALMOX,
        actorId: "almox-1",
        dataLimite: DATA_LIMITE,
        homologado: true,
        grupoCodigo: "SODA",
      }),
      hasCode("IBC_ENTRADA_JA_ABERTA", 409),
    );
    assert.deepEqual(softDelete.mock.calls[0]?.arguments, ["ibc-novo"]);
    assert.equal(resolver.mock.callCount(), 0);
  });
});
