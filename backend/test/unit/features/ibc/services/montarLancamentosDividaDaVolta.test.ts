import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { montarLancamentosDividaDaVolta } from "../../../../../src/features/ibc/services/montarLancamentosDividaDaVolta";
import type { FicouNaViagem } from "../../../../../src/features/ibc/services/planejarFechamentoViagem";

const base = {
  expedicaoIbcId: "exp-1",
  codCar: 202,
  actorId: "almox-1",
  codRepDe: (numPed: string) => (numPed === "20" ? 15 : numPed === "21" ? 15 : null),
};

const ficou = (over: Partial<FicouNaViagem> = {}): FicouNaViagem => ({
  ibcId: "ibc-1",
  identificador: "H1",
  modalidade: "EMPRESTIMO",
  codCli: "C",
  cliente: "Gama",
  numPed: "20",
  ...over,
});

describe("montarLancamentosDividaDaVolta", () => {
  it("lança +1 no empréstimo e na troca de empréstimo com o codRep congelado", () => {
    const lancamentos = montarLancamentosDividaDaVolta({
      ...base,
      ficaram: [
        ficou(),
        ficou({ ibcId: "ibc-troca", identificador: "H2", numPed: "21" }),
      ],
    });
    assert.deepEqual(
      lancamentos.map((item) => [item.ibcId, item.quantidade, item.codRep, item.tipo]),
      [
        ["ibc-1", 1, 15, "DIVIDA"],
        ["ibc-troca", 1, 15, "DIVIDA"],
      ],
    );
  });

  it("não lança venda, retorno nem pedido misto", () => {
    const lancamentos = montarLancamentosDividaDaVolta({
      ...base,
      ficaram: [ficou({ modalidade: "VENDA", numPed: "10", ibcId: "ibc-venda" })],
    });
    assert.deepEqual(lancamentos, []);
    assert.deepEqual(montarLancamentosDividaDaVolta({ ...base, ficaram: [] }), []);
  });

  it("grava a dívida sem representante quando a carga fechada não tem codRep", () => {
    const [lancamento] = montarLancamentosDividaDaVolta({
      ...base,
      ficaram: [ficou({ numPed: "99", ibcId: "ibc-sem" })],
    });
    assert.equal(lancamento?.codRep, null);
    assert.equal(lancamento?.quantidade, 1);
    assert.equal(lancamento?.expedicaoIbcId, "exp-1");
  });
});
