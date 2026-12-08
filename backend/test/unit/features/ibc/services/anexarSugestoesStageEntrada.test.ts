import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  anexarSugestoesStageEntrada,
  IbcNoClienteParaSugestao,
} from "../../../../../src/features/ibc/services/anexarSugestoesStageEntrada";

function ibc(overrides: Partial<IbcNoClienteParaSugestao> = {}): IbcNoClienteParaSugestao {
  return {
    codCli: "C1",
    identificador: "HMH00002",
    grupoCodigo: "G1",
    homologado: true,
    corHex: "#112233",
    universal: false,
    ...overrides,
  };
}

function stage(codCli: string | null, id = "stage-1") {
  return { id, codCli, numPed: codCli ? "10" : null };
}

describe("anexarSugestoesStageEntrada", () => {
  it("anexa só os IBCs do codCli do stage, em ordem de identificador", () => {
    const [comCliente] = anexarSugestoesStageEntrada(
      [stage("C1")],
      [
        ibc({ identificador: "HMH00010" }),
        ibc({ identificador: "HMH00002", grupoCodigo: "G9", corHex: "#AABBCC" }),
        ibc({
          codCli: "C2",
          identificador: "NH00001",
          grupoCodigo: null,
          homologado: false,
          corHex: "#000000",
          universal: true,
        }),
      ],
    );

    assert.deepEqual(comCliente?.sugestoes, [
      {
        identificador: "HMH00002",
        grupoCodigo: "G9",
        homologado: true,
        corHex: "#AABBCC",
        universal: false,
      },
      {
        identificador: "HMH00010",
        grupoCodigo: "G1",
        homologado: true,
        corHex: "#112233",
        universal: false,
      },
    ]);
  });

  it("devolve lista vazia sem codCli e quando o cliente não tem IBC", () => {
    const anexados = anexarSugestoesStageEntrada(
      [stage(null, "chegaram"), stage("   ", "branco"), stage("C9", "sem-ibc")],
      [ibc()],
    );

    assert.deepEqual(anexados.map((item) => item.sugestoes), [[], [], []]);
  });

  it("não repete o mesmo identificador e reparte a mesma lista entre stages do cliente", () => {
    const anexados = anexarSugestoesStageEntrada(
      [stage("C1", "a"), stage(" C1 ", "b")],
      [
        ibc({ identificador: "HMH00002" }),
        ibc({ identificador: "HMH00002", grupoCodigo: "OUTRO" }),
      ],
    );

    assert.equal(anexados[0]?.sugestoes.length, 1);
    assert.equal(anexados[0]?.sugestoes[0]?.grupoCodigo, "G1");
    assert.deepEqual(anexados[0]?.sugestoes, anexados[1]?.sugestoes);
    assert.notEqual(anexados[0]?.sugestoes, anexados[1]?.sugestoes);
  });
});
