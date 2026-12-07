import { describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import { Role } from "@prisma/client";
import { AppError } from "../../../../../src/utils/AppError";
import {
  CadastrarStageTrocaIbcUseCase,
  ibcInspecionavelDoStage,
} from "../../../../../src/features/ibc/useCases/CadastrarStageTrocaIbc.use-case";
import { StageTrocaParaCadastro } from "../../../../../src/features/ibc/repositories/IbcConciliacaoRepository";

const hasCode = (code: string) => (error: unknown) => {
  assert.ok(error instanceof AppError);
  assert.equal(error.code, code);
  return true;
};

describe("CadastrarStageTrocaIbcUseCase", () => {
  it("recusa a inspeção antes do cadastro e oferece o IBC depois", () => {
    assert.throws(() => ibcInspecionavelDoStage({ ibcCadastradoId: null }), hasCode("IBC_STAGE_SEM_CADASTRO"));
    assert.equal(ibcInspecionavelDoStage({ ibcCadastradoId: "ibc-novo" }), "ibc-novo");
  });

  it("cadastra Não homologado ligado a quem ficou, sem abater a abertura", async () => {
    const stage: StageTrocaParaCadastro = { id: "stage-1", ibcId: "ibc-30", ibcCadastradoId: null };
    const vincular = mock.fn(async (_stageId: string, ibcNovoId: string) => {
      stage.ibcCadastradoId = ibcNovoId;
      return true;
    });
    const softDelete = mock.fn(async () => undefined);
    const abrir = mock.fn(async () => ({ id: "entrada" }));
    const useCase = new CadastrarStageTrocaIbcUseCase(
      {
        findStage: async () => stage,
        vincularCadastroStage: vincular,
      },
      {
        createNovoIbcs: async (data) => {
          assert.equal(data.aquisicao, "TROCA");
          assert.equal(data.tipoCadastro, "TROCA");
          assert.equal(data.prefixo, "NHS");
          assert.equal(data.dataLimite, null);
          return [{
            id: "ibc-novo",
            identificador: "NHS0001",
            tipoCadastro: "TROCA",
            aptidao: "INAPTO",
            motivoInaptidao: "AGUARDANDO_INSPECAO",
            custodia: "PATIO",
            dataLimite: null,
            primeiraInspecaoEm: null,
            baixadoEm: null,
            createdAt: new Date(),
          }];
        },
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
      { execute: abrir },
    );

    const cadastrado = await useCase.execute({
      stageId: "stage-1",
      actorRole: Role.ALMOX,
      actorId: "almox-1",
      homologado: false,
      grupoCodigo: "SODA",
    });

    assert.deepEqual(cadastrado, { stageId: "stage-1", ibcId: "ibc-novo", identificador: "NHS0001" });
    assert.deepEqual(vincular.mock.calls[0]?.arguments, ["stage-1", "ibc-novo", "ibc-30"]);
    assert.equal(softDelete.mock.callCount(), 0);
    assert.equal(abrir.mock.calls[0]?.arguments[0].origem, "TROCA");
    assert.deepEqual(await useCase.oferecerInspecao("stage-1"), { ibcId: "ibc-novo" });
  });

  it("aceita Container universal sem grupo", async () => {
    const useCase = new CadastrarStageTrocaIbcUseCase(
      {
        findStage: async () => ({ id: "stage-2", ibcId: null, ibcCadastradoId: null }),
        vincularCadastroStage: async () => true,
      },
      {
        createNovoIbcs: async (data) => {
          assert.equal(data.prefixo, "NH");
          return [{
            id: "ibc-u",
            identificador: "NH0001",
            tipoCadastro: "TROCA",
            aptidao: "INAPTO",
            motivoInaptidao: "AGUARDANDO_INSPECAO",
            custodia: "PATIO",
            dataLimite: null,
            primeiraInspecaoEm: null,
            baixadoEm: null,
            createdAt: new Date(),
          }];
        },
        softDelete: async () => undefined,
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
      { execute: async () => ({ id: "entrada" }) },
    );
    const cadastrado = await useCase.execute({
      stageId: "stage-2",
      actorRole: Role.ADMIN,
      actorId: "almox-1",
      homologado: false,
    });
    assert.equal(cadastrado.identificador, "NH0001");
  });
});
