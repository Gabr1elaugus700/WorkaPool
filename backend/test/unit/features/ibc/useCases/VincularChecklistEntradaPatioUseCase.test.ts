import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Role } from "@prisma/client";
import { VincularChecklistEntradaPatioUseCase } from "../../../../../src/features/ibc/useCases/VincularChecklistEntradaPatio.use-case";
import { IIbcEntradaPatioRepository } from "../../../../../src/features/ibc/repositories/IIbcEntradaPatioRepository";
import {
  ChecklistEntradaGravado,
  ContextoChecklistEntrada,
  ModeloChecklistEntrada,
} from "../../../../../src/features/ibc/types/IbcEntradaPatio.types";
import type { IbcChecklistMomento } from "../../../../../src/features/ibc/utils/ibcChecklistMomento";
import type { IbcMotivoInaptidao } from "../../../../../src/features/ibc/types/IbcCadastro.types";
import { AppError } from "../../../../../src/utils/AppError";

const ABERTO = new Date("2026-12-01T19:00:00.000Z");
const NOW = new Date("2026-12-01T21:00:00.000Z");
const VINCULO_ANTIGO = new Date("2026-11-01T12:00:00.000Z");
const PRIMEIRA_INSPECAO = new Date("2026-10-02T15:00:00.000Z");

type Modelo = ModeloChecklistEntrada;

type IbcState = {
  baixadoEm: Date | null;
  produtoId: string | null;
  aptidao: "APTO" | "INAPTO";
  motivoInaptidao: IbcMotivoInaptidao | null;
  primeiraInspecaoEm: Date | null;
  entrada: { id: string; abertoEm: Date; inspecionados: string[] } | null;
  vinculos: Array<{ checklistModeloId: string; vinculadoEm: Date; vinculadoPorId?: string }>;
  padraoIds: string[];
  modelos: Modelo[];
};

function modelo(
  checklistModeloId: string,
  momentos: IbcChecklistMomento[],
  patch: Partial<Modelo> = {},
): Modelo {
  return {
    nome: checklistModeloId,
    ativo: true,
    tipo: "IBC",
    ...patch,
    checklistModeloId,
    momentos,
  };
}

function ibcPendente(patch: Partial<IbcState> = {}): IbcState {
  return {
    baixadoEm: null,
    produtoId: "produto-1",
    aptidao: "INAPTO",
    motivoInaptidao: "AGUARDANDO_INSPECAO",
    primeiraInspecaoEm: null,
    entrada: { id: "entrada-1", abertoEm: ABERTO, inspecionados: [] },
    vinculos: [],
    padraoIds: [],
    modelos: [],
    ...patch,
  };
}

function montar(ibc: IbcState | null, ibcId: string, modeloSolicitadoId: string | null): ContextoChecklistEntrada | null {
  if (!ibc) return null;
  const porId = new Map(ibc.modelos.map((item) => [item.checklistModeloId, item]));
  const exigir = (id: string): Modelo => {
    const encontrado = porId.get(id);
    if (!encontrado) throw new Error(`modelo ausente no teste: ${id}`);
    return encontrado;
  };
  return {
    ibcId,
    baixadoEm: ibc.baixadoEm,
    entrada: ibc.entrada,
    vinculos: ibc.vinculos.map((vinculo) => ({
      ...exigir(vinculo.checklistModeloId),
      vinculadoEm: vinculo.vinculadoEm,
      vinculadoPorId: vinculo.vinculadoPorId ?? "user-1",
    })),
    padroes: ibc.padraoIds.map((id) => exigir(id)),
    catalogo: ibc.modelos,
    modeloSolicitado: modeloSolicitadoId ? porId.get(modeloSolicitadoId) ?? null : null,
  };
}

function setup(ibc: IbcState | null) {
  const gravados: ChecklistEntradaGravado[] = [];
  const definicoes: string[] = [];
  const repository = {
    async abrir() {
      throw new Error("abrir não entra no vínculo da entrada");
    },
    async listPendentes() {
      return [];
    },
    async concluir() {
      throw new Error("concluir não entra no vínculo da entrada");
    },
    async lerContextoChecklistEntrada(ibcId: string) {
      return montar(ibc, ibcId, null);
    },
    async definirChecklistEntrada(ibcId: string, checklistModeloId: string, decidir) {
      definicoes.push(checklistModeloId);
      const definicao = decidir(montar(ibc, ibcId, checklistModeloId));
      if (definicao.acao === "manter") {
        gravados.push(definicao.gravado);
        return definicao.gravado;
      }
      if (definicao.acao === "substituir" && ibc) {
        ibc.vinculos = ibc.vinculos.filter(
          (vinculo) => vinculo.checklistModeloId !== definicao.removerChecklistModeloId,
        );
      }
      const gravado = definicao.gravado;
      ibc?.vinculos.push({ checklistModeloId: gravado.checklistModeloId, vinculadoEm: gravado.vinculadoEm });
      gravados.push(gravado);
      return gravado;
    },
  } as IIbcEntradaPatioRepository;
  return {
    useCase: new VincularChecklistEntradaPatioUseCase(repository, () => NOW),
    gravados,
    definicoes,
    ibc,
  };
}

function hasCode(code: string, statusCode: number) {
  return (error: unknown) => error instanceof AppError && error.code === code && error.statusCode === statusCode;
}

const comando = {
  actorRole: Role.ALMOX,
  actorId: "user-9",
  ibcId: "ibc-1",
  checklistModeloId: "soda",
};

describe("VincularChecklistEntradaPatioUseCase", () => {
  it("sem checklist de entrada oferece vincular e não sugere padrão", async () => {
    const soda = modelo("soda", ["ENTRADA_PATIO"], { nome: "Checklist Soda" });
    const { useCase } = setup(ibcPendente({ modelos: [soda] }));

    const escolha = await useCase.lerEscolha("ibc-1");

    assert.equal(escolha.escolha, "vincular");
    assert.equal(escolha.sugestaoChecklistModeloId, null);
    assert.deepEqual(escolha.opcoesChecklist, [{ checklistModeloId: "soda", nome: "Checklist Soda" }]);
  });

  it("ignora checklist avulso e preserva o vínculo ao gravar o de entrada", async () => {
    const avulso = modelo("avulso", [], { nome: "Avulso" });
    const soda = modelo("soda", ["ENTRADA_PATIO"], { nome: "Checklist Soda" });
    const { useCase, gravados, ibc } = setup(ibcPendente({
      modelos: [avulso, soda],
      vinculos: [{ checklistModeloId: "avulso", vinculadoEm: VINCULO_ANTIGO }],
    }));

    const escolha = await useCase.lerEscolha("ibc-1");
    const gravado = await useCase.execute(comando);

    assert.equal(escolha.escolha, "vincular");
    assert.equal(escolha.sugestaoChecklistModeloId, null);
    assert.deepEqual(escolha.opcoesChecklist.map((opcao) => opcao.checklistModeloId), ["soda"]);
    assert.equal(gravado.situacao, "ENTRADA_PATIO");
    assert.equal(gravado.vinculadoPorId, "user-9");
    assert.equal(gravado.vinculadoEm.toISOString(), NOW.toISOString());
    assert.deepEqual(gravados, [gravado]);
    assert.deepEqual(
      ibc?.vinculos.map((vinculo) => ({ id: vinculo.checklistModeloId, em: vinculo.vinculadoEm.toISOString() })),
      [
        { id: "avulso", em: VINCULO_ANTIGO.toISOString() },
        { id: "soda", em: NOW.toISOString() },
      ],
    );
  });

  it("sugere o padrão quando existe exatamente um elegível", async () => {
    const soda = modelo("soda", ["ENTRADA_PATIO"], { nome: "Checklist Soda" });
    const estrutura = modelo("estrutura", ["ENTRADA_PATIO"], { nome: "Estrutural" });
    const { useCase } = setup(ibcPendente({
      modelos: [estrutura, soda],
      padraoIds: ["soda"],
    }));

    const escolha = await useCase.lerEscolha("ibc-1");

    assert.equal(escolha.escolha, "vincular");
    assert.equal(escolha.sugestaoChecklistModeloId, "soda");
    assert.deepEqual(
      escolha.opcoesChecklist.map((opcao) => opcao.checklistModeloId),
      ["soda", "estrutura"],
    );
  });

  it("deixa a sugestão vazia quando há vários padrões elegíveis", async () => {
    const soda = modelo("soda", ["ENTRADA_PATIO"], { nome: "Checklist Soda" });
    const estrutura = modelo("estrutura", ["ENTRADA_PATIO"], { nome: "Estrutural" });
    const { useCase } = setup(ibcPendente({
      modelos: [soda, estrutura],
      padraoIds: ["soda", "estrutura"],
    }));

    const escolha = await useCase.lerEscolha("ibc-1");

    assert.equal(escolha.escolha, "vincular");
    assert.equal(escolha.sugestaoChecklistModeloId, null);
    assert.equal(escolha.opcoesChecklist.length, 2);
  });

  it("não sugere padrão inativo nem padrão sem o momento Entrada no pátio", async () => {
    const inativo = modelo("inativo", ["ENTRADA_PATIO"], { nome: "Inativo", ativo: false });
    const saida = modelo("saida", ["SAIDA_VIAGEM"], { nome: "Saída" });
    const estrutura = modelo("estrutura", ["ENTRADA_PATIO"], { nome: "Estrutural" });
    const { useCase } = setup(ibcPendente({
      modelos: [inativo, saida, estrutura],
      padraoIds: ["inativo", "saida"],
    }));

    const escolha = await useCase.lerEscolha("ibc-1");

    assert.equal(escolha.escolha, "vincular");
    assert.equal(escolha.sugestaoChecklistModeloId, null);
    assert.deepEqual(escolha.opcoesChecklist, [{ checklistModeloId: "estrutura", nome: "Estrutural" }]);
  });

  it("mantém vincular com catálogo elegível vazio", async () => {
    const { useCase } = setup(ibcPendente());

    const escolha = await useCase.lerEscolha("ibc-1");

    assert.equal(escolha.escolha, "vincular");
    assert.equal(escolha.sugestaoChecklistModeloId, null);
    assert.deepEqual(escolha.opcoesChecklist, []);
  });

  it("substitui o checklist vinculado nesta entrada enquanto ele não foi inspecionado", async () => {
    const avulso = modelo("avulso", [], { nome: "Avulso" });
    const soda = modelo("soda", ["ENTRADA_PATIO"], { nome: "Checklist Soda" });
    const estrutura = modelo("estrutura", ["ENTRADA_PATIO"], { nome: "Estrutural" });
    const { useCase, ibc } = setup(ibcPendente({
      modelos: [avulso, soda, estrutura],
      padraoIds: ["soda"],
      vinculos: [
        { checklistModeloId: "avulso", vinculadoEm: VINCULO_ANTIGO },
        { checklistModeloId: "soda", vinculadoEm: ABERTO },
      ],
    }));

    const escolha = await useCase.lerEscolha("ibc-1");
    const gravado = await useCase.execute({ ...comando, checklistModeloId: "estrutura" });

    assert.equal(escolha.escolha, "substituir");
    assert.equal(escolha.sugestaoChecklistModeloId, null);
    assert.deepEqual(
      escolha.opcoesChecklist.map((opcao) => opcao.checklistModeloId),
      ["soda", "estrutura"],
    );
    assert.equal(gravado.checklistModeloId, "estrutura");
    assert.equal(gravado.situacao, "ENTRADA_PATIO");
    assert.equal(gravado.vinculadoPorId, "user-9");
    assert.equal(gravado.vinculadoEm.toISOString(), NOW.toISOString());
    assert.deepEqual(
      ibc?.vinculos.map((vinculo) => ({ id: vinculo.checklistModeloId, em: vinculo.vinculadoEm.toISOString() })),
      [
        { id: "avulso", em: VINCULO_ANTIGO.toISOString() },
        { id: "estrutura", em: NOW.toISOString() },
      ],
    );
  });

  it("repetir o checklist já vinculado nesta entrada mantém o vínculo", async () => {
    const soda = modelo("soda", ["ENTRADA_PATIO"], { nome: "Checklist Soda" });
    const estrutura = modelo("estrutura", ["ENTRADA_PATIO"], { nome: "Estrutural" });
    const { useCase, ibc } = setup(ibcPendente({
      modelos: [soda, estrutura],
      padraoIds: ["estrutura"],
      vinculos: [{ checklistModeloId: "soda", vinculadoEm: ABERTO, vinculadoPorId: "user-1" }],
    }));

    const escolha = await useCase.lerEscolha("ibc-1");
    const gravado = await useCase.execute(comando);

    assert.equal(escolha.escolha, "substituir");
    assert.equal(escolha.sugestaoChecklistModeloId, null);
    assert.equal(gravado.checklistModeloId, "soda");
    assert.equal(gravado.vinculadoPorId, "user-1");
    assert.equal(gravado.vinculadoEm.toISOString(), ABERTO.toISOString());
    assert.deepEqual(ibc?.vinculos, [
      { checklistModeloId: "soda", vinculadoEm: ABERTO, vinculadoPorId: "user-1" },
    ]);
  });

  it("recusa substituir quando o checklist de entrada foi vinculado antes da abertura", async () => {
    const soda = modelo("soda", ["ENTRADA_PATIO"], { nome: "Checklist Soda" });
    const estrutura = modelo("estrutura", ["ENTRADA_PATIO"], { nome: "Estrutural" });
    const { useCase, gravados, ibc } = setup(ibcPendente({
      modelos: [soda, estrutura],
      vinculos: [{ checklistModeloId: "soda", vinculadoEm: VINCULO_ANTIGO }],
    }));

    const escolha = await useCase.lerEscolha("ibc-1");
    await assert.rejects(
      () => useCase.execute({ ...comando, checklistModeloId: "estrutura" }),
      hasCode("IBC_ENTRADA_CHECKLIST_JA_DEFINIDO", 409),
    );

    assert.equal(escolha.escolha, "nenhuma");
    assert.equal(escolha.sugestaoChecklistModeloId, null);
    assert.deepEqual(escolha.opcoesChecklist, [{ checklistModeloId: "estrutura", nome: "Estrutural" }]);
    assert.equal(gravados.length, 0);
    assert.deepEqual(ibc?.vinculos.map((vinculo) => vinculo.checklistModeloId), ["soda"]);
  });

  it("recusa com 409, a mensagem e o id do IBC quando o checklist de entrada já está definido", async () => {
    const soda = modelo("soda", ["ENTRADA_PATIO"], { nome: "Checklist Soda" });
    const estrutura = modelo("estrutura", ["ENTRADA_PATIO"], { nome: "Estrutural" });
    const { useCase, gravados } = setup(ibcPendente({
      modelos: [soda, estrutura],
      vinculos: [{ checklistModeloId: "soda", vinculadoEm: VINCULO_ANTIGO }],
    }));

    await assert.rejects(
      () => useCase.execute({ ...comando, checklistModeloId: "estrutura" }),
      (error: unknown) => {
        assert.ok(error instanceof AppError);
        assert.equal(error.statusCode, 409);
        assert.equal(error.code, "IBC_ENTRADA_CHECKLIST_JA_DEFINIDO");
        assert.equal(error.message, "Este IBC já tem checklist de entrada");
        assert.deepEqual(error.details, { id: "ibc-1" });
        return true;
      },
    );
    assert.equal(gravados.length, 0);
  });

  it("recusa substituir depois da inspeção desta entrada nesse checklist", async () => {
    const soda = modelo("soda", ["ENTRADA_PATIO"], { nome: "Checklist Soda" });
    const estrutura = modelo("estrutura", ["ENTRADA_PATIO"], { nome: "Estrutural" });
    const { useCase, gravados, ibc } = setup(ibcPendente({
      modelos: [soda, estrutura],
      entrada: { id: "entrada-1", abertoEm: ABERTO, inspecionados: ["soda"] },
      vinculos: [{ checklistModeloId: "soda", vinculadoEm: ABERTO, vinculadoPorId: "user-1" }],
    }));

    const escolha = await useCase.lerEscolha("ibc-1");
    await assert.rejects(
      () => useCase.execute({ ...comando, checklistModeloId: "estrutura" }),
      hasCode("IBC_ENTRADA_CHECKLIST_JA_DEFINIDO", 409),
    );

    assert.equal(escolha.escolha, "nenhuma");
    assert.equal(escolha.sugestaoChecklistModeloId, null);
    assert.equal(gravados.length, 0);
    assert.deepEqual(ibc?.vinculos.map((vinculo) => vinculo.checklistModeloId), ["soda"]);
  });

  it("não trava a substituição por inspeção de outro checklist nem por inspeção anterior", async () => {
    const avulso = modelo("avulso", [], { nome: "Avulso" });
    const saida = modelo("saida", ["SAIDA_VIAGEM"], { nome: "Saída" });
    const soda = modelo("soda", ["ENTRADA_PATIO"], { nome: "Checklist Soda" });
    const estrutura = modelo("estrutura", ["ENTRADA_PATIO"], { nome: "Estrutural" });
    const { useCase, ibc } = setup(ibcPendente({
      primeiraInspecaoEm: PRIMEIRA_INSPECAO,
      modelos: [avulso, saida, soda, estrutura],
      entrada: { id: "entrada-1", abertoEm: ABERTO, inspecionados: ["avulso", "saida"] },
      vinculos: [
        { checklistModeloId: "avulso", vinculadoEm: VINCULO_ANTIGO, vinculadoPorId: "user-1" },
        { checklistModeloId: "saida", vinculadoEm: VINCULO_ANTIGO, vinculadoPorId: "user-1" },
        { checklistModeloId: "soda", vinculadoEm: ABERTO, vinculadoPorId: "user-1" },
      ],
    }));

    const escolha = await useCase.lerEscolha("ibc-1");
    await useCase.execute({ ...comando, checklistModeloId: "estrutura" });

    assert.equal(escolha.escolha, "substituir");
    assert.equal(escolha.sugestaoChecklistModeloId, null);
    assert.deepEqual(
      ibc?.vinculos.map((vinculo) => vinculo.checklistModeloId),
      ["avulso", "saida", "estrutura"],
    );
    assert.deepEqual(ibc?.entrada?.inspecionados, ["avulso", "saida"]);
    assert.equal(ibc?.primeiraInspecaoEm?.toISOString(), PRIMEIRA_INSPECAO.toISOString());
  });

  it("recusa substituir quando há mais de um checklist de entrada", async () => {
    const soda = modelo("soda", ["ENTRADA_PATIO"], { nome: "Checklist Soda" });
    const estrutura = modelo("estrutura", ["ENTRADA_PATIO"], { nome: "Estrutural" });
    const quimico = modelo("quimico", ["ENTRADA_PATIO"], { nome: "Químico" });
    const { useCase, gravados, ibc } = setup(ibcPendente({
      modelos: [soda, estrutura, quimico],
      vinculos: [
        { checklistModeloId: "soda", vinculadoEm: VINCULO_ANTIGO, vinculadoPorId: "user-1" },
        { checklistModeloId: "estrutura", vinculadoEm: ABERTO, vinculadoPorId: "user-1" },
      ],
    }));

    const escolha = await useCase.lerEscolha("ibc-1");
    await assert.rejects(
      () => useCase.execute({ ...comando, checklistModeloId: "quimico" }),
      hasCode("IBC_ENTRADA_CHECKLIST_JA_DEFINIDO", 409),
    );

    assert.equal(escolha.escolha, "nenhuma");
    assert.equal(escolha.sugestaoChecklistModeloId, null);
    assert.equal(gravados.length, 0);
    assert.deepEqual(ibc?.vinculos.map((vinculo) => vinculo.checklistModeloId), ["soda", "estrutura"]);
  });

  it("permite uma segunda substituição enquanto esta entrada não inspecionou o checklist", async () => {
    const soda = modelo("soda", ["ENTRADA_PATIO"], { nome: "Checklist Soda" });
    const estrutura = modelo("estrutura", ["ENTRADA_PATIO"], { nome: "Estrutural" });
    const { useCase, ibc } = setup(ibcPendente({
      modelos: [soda, estrutura],
      padraoIds: ["estrutura"],
      vinculos: [{ checklistModeloId: "soda", vinculadoEm: ABERTO, vinculadoPorId: "user-1" }],
    }));

    await useCase.execute({ ...comando, checklistModeloId: "estrutura" });
    const escolha = await useCase.lerEscolha("ibc-1");
    await useCase.execute({ ...comando, checklistModeloId: "soda" });

    assert.equal(escolha.escolha, "substituir");
    assert.equal(escolha.sugestaoChecklistModeloId, null);
    assert.deepEqual(
      escolha.opcoesChecklist.map((opcao) => opcao.checklistModeloId),
      ["soda", "estrutura"],
    );
    assert.deepEqual(
      ibc?.vinculos.map((vinculo) => ({ id: vinculo.checklistModeloId, em: vinculo.vinculadoEm.toISOString() })),
      [{ id: "soda", em: NOW.toISOString() }],
    );
  });

  it("não altera aptidão nem inspeção ao substituir", async () => {
    const soda = modelo("soda", ["ENTRADA_PATIO"], { nome: "Checklist Soda" });
    const estrutura = modelo("estrutura", ["ENTRADA_PATIO"], { nome: "Estrutural" });
    const { useCase, ibc } = setup(ibcPendente({
      modelos: [soda, estrutura],
      primeiraInspecaoEm: PRIMEIRA_INSPECAO,
      vinculos: [{ checklistModeloId: "soda", vinculadoEm: ABERTO, vinculadoPorId: "user-1" }],
    }));
    const antes = {
      aptidao: ibc?.aptidao,
      motivoInaptidao: ibc?.motivoInaptidao,
      primeiraInspecaoEm: ibc?.primeiraInspecaoEm?.toISOString() ?? null,
      inspecionados: ibc?.entrada?.inspecionados ?? [],
    };

    await useCase.execute({ ...comando, actorRole: Role.ADMIN, checklistModeloId: "estrutura" });

    assert.deepEqual(
      {
        aptidao: ibc?.aptidao,
        motivoInaptidao: ibc?.motivoInaptidao,
        primeiraInspecaoEm: ibc?.primeiraInspecaoEm?.toISOString() ?? null,
        inspecionados: ibc?.entrada?.inspecionados ?? [],
      },
      antes,
    );
    assert.equal(antes.aptidao, "INAPTO");
    assert.equal(antes.motivoInaptidao, "AGUARDANDO_INSPECAO");
    assert.deepEqual(ibc?.vinculos.map((vinculo) => vinculo.checklistModeloId), ["estrutura"]);
  });

  it("recusa a substituição para papel que não é ADMIN nem ALMOX e não grava", async () => {
    const soda = modelo("soda", ["ENTRADA_PATIO"], { nome: "Checklist Soda" });
    const estrutura = modelo("estrutura", ["ENTRADA_PATIO"], { nome: "Estrutural" });
    for (const actorRole of [Role.LOGISTICA, Role.GERENTE_DPTO]) {
      const { useCase, gravados, definicoes, ibc } = setup(ibcPendente({
        modelos: [soda, estrutura],
        vinculos: [{ checklistModeloId: "soda", vinculadoEm: ABERTO, vinculadoPorId: "user-1" }],
      }));
      await assert.rejects(
        () => useCase.execute({ ...comando, actorRole, checklistModeloId: "estrutura" }),
        hasCode("IBC_ENTRADA_FORBIDDEN", 403),
      );
      assert.equal(gravados.length, 0);
      assert.equal(definicoes.length, 0);
      assert.deepEqual(ibc?.vinculos.map((vinculo) => vinculo.checklistModeloId), ["soda"]);
    }
  });

  it("recusa o comando sem entrada pendente", async () => {
    const soda = modelo("soda", ["ENTRADA_PATIO"]);
    const { useCase, gravados } = setup(ibcPendente({ modelos: [soda], entrada: null }));

    await assert.rejects(() => useCase.execute(comando), hasCode("IBC_ENTRADA_NAO_ENCONTRADA", 404));
    assert.equal(gravados.length, 0);
  });

  it("recusa IBC ausente ou baixado", async () => {
    const ausente = setup(null);
    await assert.rejects(() => ausente.useCase.execute(comando), hasCode("IBC_NOT_FOUND", 404));
    assert.equal(ausente.gravados.length, 0);

    const baixado = setup(ibcPendente({
      baixadoEm: NOW,
      modelos: [modelo("soda", ["ENTRADA_PATIO"])],
    }));
    await assert.rejects(() => baixado.useCase.execute(comando), hasCode("IBC_NOT_FOUND", 404));
    assert.equal(baixado.gravados.length, 0);
  });

  it("recusa checklist inexistente, inativo, de Vistoria ou sem o momento", async () => {
    const casos: Array<{ modelos: Modelo[]; code: string; status: number }> = [
      { modelos: [], code: "IBC_CHECKLIST_NOT_FOUND", status: 404 },
      { modelos: [modelo("soda", ["ENTRADA_PATIO"], { ativo: false })], code: "IBC_CHECKLIST_INATIVO", status: 422 },
      { modelos: [modelo("soda", ["ENTRADA_PATIO"], { tipo: "VISTORIA" })], code: "IBC_CHECKLIST_TIPO_INVALIDO", status: 422 },
      { modelos: [modelo("soda", ["SAIDA_VIAGEM"])], code: "IBC_ENTRADA_CHECKLIST_SEM_MOMENTO", status: 422 },
    ];
    for (const caso of casos) {
      const { useCase, gravados } = setup(ibcPendente({ modelos: caso.modelos }));
      await assert.rejects(() => useCase.execute(comando), hasCode(caso.code, caso.status));
      assert.equal(gravados.length, 0);
    }
  });

  it("recusa papel que não é ADMIN nem ALMOX e não grava", async () => {
    const soda = modelo("soda", ["ENTRADA_PATIO"]);
    for (const actorRole of [Role.LOGISTICA, Role.GERENTE_DPTO, Role.VENDAS]) {
      const { useCase, gravados, definicoes } = setup(ibcPendente({ modelos: [soda] }));
      await assert.rejects(
        () => useCase.execute({ ...comando, actorRole }),
        hasCode("IBC_ENTRADA_FORBIDDEN", 403),
      );
      assert.equal(gravados.length, 0);
      assert.equal(definicoes.length, 0);
    }
  });

  it("não altera aptidão nem inspeção ao vincular", async () => {
    const soda = modelo("soda", ["ENTRADA_PATIO"], { nome: "Checklist Soda" });
    const { useCase, ibc } = setup(ibcPendente({
      modelos: [soda],
      primeiraInspecaoEm: PRIMEIRA_INSPECAO,
      entrada: { id: "entrada-1", abertoEm: ABERTO, inspecionados: [] },
    }));
    const antes = {
      aptidao: ibc?.aptidao,
      motivoInaptidao: ibc?.motivoInaptidao,
      primeiraInspecaoEm: ibc?.primeiraInspecaoEm?.toISOString() ?? null,
      inspecionados: ibc?.entrada?.inspecionados ?? [],
    };

    await useCase.execute({ ...comando, actorRole: Role.ADMIN });

    assert.deepEqual(
      {
        aptidao: ibc?.aptidao,
        motivoInaptidao: ibc?.motivoInaptidao,
        primeiraInspecaoEm: ibc?.primeiraInspecaoEm?.toISOString() ?? null,
        inspecionados: ibc?.entrada?.inspecionados ?? [],
      },
      antes,
    );
    assert.equal(antes.aptidao, "INAPTO");
    assert.equal(antes.motivoInaptidao, "AGUARDANDO_INSPECAO");
    assert.equal(antes.primeiraInspecaoEm, PRIMEIRA_INSPECAO.toISOString());
    assert.deepEqual(antes.inspecionados, []);
  });
});
