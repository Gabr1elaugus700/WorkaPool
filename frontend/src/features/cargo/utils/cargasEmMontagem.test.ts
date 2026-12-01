import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { CargaSituacao } from "../types/cargo.types.ts";
import { UserRole } from "../types/roles.types.ts";
import { cargasEmMontagem } from "./cargasEmMontagem.ts";

describe("cargasEmMontagem", () => {
  it("VENDAS vê só carga ABERTA", () => {
    assert.deepEqual(cargasEmMontagem.situacoesPara("VENDAS"), [
      CargaSituacao.ABERTA,
    ]);
  });

  it("demais papéis veem ABERTA e SOLICITADA", () => {
    const papeis: UserRole[] = [
      "ADMIN",
      "LOGISTICA",
      "GERENTE_DPTO",
      "ALMOX",
      "USER",
      "MOTORISTA",
    ];

    for (const papel of papeis) {
      assert.deepEqual(cargasEmMontagem.situacoesPara(papel), [
        CargaSituacao.ABERTA,
        CargaSituacao.SOLICITADA,
      ]);
    }
  });

  it("não inclui fechada, cancelada nem entregue", () => {
    for (const papel of ["VENDAS", "LOGISTICA"] as const) {
      const situacoes = cargasEmMontagem.situacoesPara(papel);
      assert.equal(situacoes.includes(CargaSituacao.FECHADA), false);
      assert.equal(situacoes.includes(CargaSituacao.CANCELADA), false);
      assert.equal(situacoes.includes(CargaSituacao.ENTREGUE), false);
    }
  });
});
