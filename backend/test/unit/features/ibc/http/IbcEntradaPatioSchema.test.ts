import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { IbcEntradaPatioHttpSchemas } from "../../../../../src/features/ibc/http/schemas/IbcEntradaPatioSchema";

describe("IbcEntradaPatioHttpSchemas", () => {
  it("não aceita CHEGARAM_A_MAIS no corpo público de abrir entrada", () => {
    const parsed = IbcEntradaPatioHttpSchemas.abrir.safeParse({ origem: "CHEGARAM_A_MAIS" });
    assert.equal(parsed.success, false);
  });

  it("aceita o cadastro do card com data limite, homologação e grupo", () => {
    const parsed = IbcEntradaPatioHttpSchemas.cadastroChegaramAMais.safeParse({
      dataLimite: "2027-06-01",
      homologado: true,
      grupoCodigo: "SODA",
    });
    assert.equal(parsed.success, true);
    if (!parsed.success) return;
    assert.equal(parsed.data.homologado, true);
    assert.equal(parsed.data.grupoCodigo, "SODA");
    assert.equal(parsed.data.dataLimite.toISOString(), "2027-06-01T00:00:00.000Z");
  });
});
