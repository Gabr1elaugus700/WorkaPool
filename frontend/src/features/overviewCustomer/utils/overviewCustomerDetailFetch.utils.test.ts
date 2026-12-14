import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  shouldFetchMixGrupos,
  shouldFetchMonthlyEvolution,
  shouldFetchPurchasedProducts,
  shouldFetchRecentCommercialMotion,
  shouldFetchStoppedProducts,
} from "./overviewCustomerDetailFetch.utils";

describe("overviewCustomerDetailFetch.utils", () => {
  it("fetches monthly evolution on overview and history tabs", () => {
    assert.equal(shouldFetchMonthlyEvolution("overview"), true);
    assert.equal(shouldFetchMonthlyEvolution("history"), true);
    assert.equal(shouldFetchMonthlyEvolution("products"), false);
    assert.equal(shouldFetchMonthlyEvolution("motion"), false);
  });

  it("fetches purchased products only on the overview tab (ABC card)", () => {
    assert.equal(shouldFetchPurchasedProducts("overview"), true);
    assert.equal(shouldFetchPurchasedProducts("products"), false);
    assert.equal(shouldFetchPurchasedProducts("history"), false);
    assert.equal(shouldFetchPurchasedProducts("motion"), false);
  });

  it("fetches mix por grupo on overview (tab badge) and products tabs", () => {
    assert.equal(shouldFetchMixGrupos("overview"), true);
    assert.equal(shouldFetchMixGrupos("products"), true);
    assert.equal(shouldFetchMixGrupos("history"), false);
    assert.equal(shouldFetchMixGrupos("motion"), false);
  });

  it("fetches recent commercial motion on overview and motion tabs", () => {
    assert.equal(shouldFetchRecentCommercialMotion("overview"), true);
    assert.equal(shouldFetchRecentCommercialMotion("motion"), true);
    assert.equal(shouldFetchRecentCommercialMotion("products"), false);
  });

  it("fetches stopped products on overview and products tabs", () => {
    assert.equal(shouldFetchStoppedProducts("overview"), true);
    assert.equal(shouldFetchStoppedProducts("products"), true);
    assert.equal(shouldFetchStoppedProducts("history"), false);
    assert.equal(shouldFetchStoppedProducts("motion"), false);
  });
});
