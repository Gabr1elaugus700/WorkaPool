import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { SugestaoStageTrocaDTO } from "../types/ibcExpedicao.types";
import { stageTrocaPlaca } from "./stageTrocaPlaca";

function sugestao(overrides: Partial<SugestaoStageTrocaDTO> = {}): SugestaoStageTrocaDTO {
  return {
    identificador: "HMS00001",
    grupoCodigo: "10",
    homologado: true,
    corHex: "#AA0000",
    universal: false,
    ...overrides,
  };
}

describe("stageTrocaPlaca", () => {
  it("não pré-seleciona grupo quando não há consenso", () => {
    assert.deepEqual(stageTrocaPlaca.inicial([]), { grupoCodigo: "", homologado: true });
    assert.deepEqual(
      stageTrocaPlaca.inicial([sugestao(), sugestao({ identificador: "HMS00002", grupoCodigo: "20" })]),
      { grupoCodigo: "", homologado: true },
    );
    assert.deepEqual(
      stageTrocaPlaca.inicial([
        sugestao({ universal: true, grupoCodigo: null, homologado: false }),
        sugestao({ identificador: "NH00002", universal: true, grupoCodigo: "10", homologado: false }),
      ]),
      { grupoCodigo: "", homologado: true },
    );
  });

  it("pré-seleciona quando todas compartilham grupo, homologação e universal", () => {
    assert.deepEqual(stageTrocaPlaca.inicial([sugestao(), sugestao({ identificador: "HMS00002" })]), {
      grupoCodigo: "10",
      homologado: true,
    });
    assert.deepEqual(
      stageTrocaPlaca.inicial([sugestao({ homologado: false, identificador: "NHS00001" })]),
      { grupoCodigo: "10", homologado: false },
    );
    assert.deepEqual(
      stageTrocaPlaca.inicial([
        sugestao({ identificador: "NH00001", universal: true, grupoCodigo: null, homologado: false, corHex: "#00AA00" }),
        sugestao({ identificador: "NH00002", universal: true, grupoCodigo: null, homologado: false, corHex: "#00AA00" }),
      ]),
      { grupoCodigo: "", homologado: false },
    );
  });

  it("clique em universal limpa o grupo e desmarca homologado", () => {
    assert.deepEqual(
      stageTrocaPlaca.daSugestao(
        sugestao({ universal: true, grupoCodigo: "10", homologado: true, identificador: "NH00007" }),
      ),
      { grupoCodigo: "", homologado: false },
    );
    assert.deepEqual(stageTrocaPlaca.daSugestao(sugestao({ grupoCodigo: null })), {
      grupoCodigo: "",
      homologado: true,
    });
  });
});
