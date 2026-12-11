import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type {
  OverviewCustomerMixDerivacao,
  OverviewCustomerMixGrupo,
} from "../types/overviewCustomerMixGrupos.types";
import {
  filterMixGruposBySearchTerm,
  formatDerivacaoLabel,
} from "./overviewCustomerMixGrupos.utils";

function derivacao(
  overrides: Partial<OverviewCustomerMixDerivacao> = {},
): OverviewCustomerMixDerivacao {
  return {
    derivationCode: "5",
    quantity: 10,
    volume: 10,
    revenue: 100,
    averagePrice: 10,
    marginPercentWeightedByRevenue: 10,
    lastPurchaseAt: "2024-06-15",
    revenueShareInGroup: 100,
    ...overrides,
  };
}

function grupo(overrides: Partial<OverviewCustomerMixGrupo> = {}): OverviewCustomerMixGrupo {
  return {
    groupCode: "G01",
    groupName: "ACIDOS",
    quantity: 40,
    volume: 40,
    revenue: 1000,
    averagePrice: 25,
    marginPercentWeightedByRevenue: 46,
    lastPurchaseAt: "2024-06-15",
    revenueShare: 87.34,
    derivacoes: [],
    ...overrides,
  };
}

describe("filterMixGruposBySearchTerm", () => {
  it("returns every row untouched when the term is blank", () => {
    const rows = [grupo(), grupo({ groupCode: "G02", groupName: "BASES" })];
    assert.deepEqual(filterMixGruposBySearchTerm(rows, "   "), rows);
  });

  it("matches by groupName and groupCode, case-insensitive", () => {
    const rows = [grupo(), grupo({ groupCode: "G02", groupName: "BASES" })];

    assert.deepEqual(
      filterMixGruposBySearchTerm(rows, "acido").map((row) => row.groupCode),
      ["G01"],
    );
    assert.deepEqual(
      filterMixGruposBySearchTerm(rows, "g02").map((row) => row.groupCode),
      ["G02"],
    );
  });

  it("keeps a group when one of its derivações' codder matches, narrowing to the matched derivações", () => {
    const rows = [
      grupo({
        derivacoes: [
          derivacao({ derivationCode: "5" }),
          derivacao({ derivationCode: "25C" }),
        ],
      }),
      grupo({ groupCode: "G02", groupName: "BASES" }),
    ];

    const result = filterMixGruposBySearchTerm(rows, "25C");

    assert.equal(result.length, 1);
    assert.equal(result[0]?.groupCode, "G01");
    assert.deepEqual(
      result[0]?.derivacoes.map((item) => item.derivationCode),
      ["25C"],
    );
  });

  it("keeps all derivações when the match is on the group itself, not a codder", () => {
    const rows = [
      grupo({
        derivacoes: [
          derivacao({ derivationCode: "5" }),
          derivacao({ derivationCode: "25C" }),
        ],
      }),
    ];

    const result = filterMixGruposBySearchTerm(rows, "ACIDOS");

    assert.deepEqual(
      result[0]?.derivacoes.map((item) => item.derivationCode),
      ["5", "25C"],
    );
  });

  it("treats 25 and 25C as distinct codders", () => {
    const rows = [
      grupo({
        derivacoes: [
          derivacao({ derivationCode: "25" }),
          derivacao({ derivationCode: "25C" }),
        ],
      }),
    ];

    // '25C' must match only the '25C' packaging, never the base '25'.
    assert.deepEqual(
      filterMixGruposBySearchTerm(rows, "25C")[0]?.derivacoes.map(
        (item) => item.derivationCode,
      ),
      ["25C"],
    );

    // '25' is a substring of both, so substring behaviour keeps both (expected).
    assert.deepEqual(
      filterMixGruposBySearchTerm(rows, "25")[0]?.derivacoes.map(
        (item) => item.derivationCode,
      ),
      ["25", "25C"],
    );
  });

  it("does not match a product code that is absent from the grupo/derivação vocabulary", () => {
    const rows = [
      grupo({
        derivacoes: [derivacao({ derivationCode: "5" })],
      }),
    ];

    // 101072 is a codpro — never part of the DTO, so it can never match.
    assert.deepEqual(filterMixGruposBySearchTerm(rows, "101072"), []);
  });
});

describe("formatDerivacaoLabel", () => {
  it("prefixes a non-empty codder, keeping 25 distinct from 25C", () => {
    assert.equal(formatDerivacaoLabel("5"), "Derivação 5");
    assert.equal(formatDerivacaoLabel("25"), "Derivação 25");
    assert.equal(formatDerivacaoLabel("25C"), "Derivação 25C");
  });

  it("falls back to a pt-BR label when the codder is empty or blank", () => {
    assert.equal(formatDerivacaoLabel(""), "Derivação (sem embalagem)");
    assert.equal(formatDerivacaoLabel("   "), "Derivação (sem embalagem)");
  });
});
