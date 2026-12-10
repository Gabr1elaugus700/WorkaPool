import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resolveOverviewCustomerStoppedProductsSignal } from "./overviewCustomerStoppedProducts.utils";

describe("resolveOverviewCustomerStoppedProductsSignal", () => {
  it("is success when nothing has stopped", () => {
    assert.strictEqual(resolveOverviewCustomerStoppedProductsSignal(0).tone, "success");
  });

  it("is warning for one to three stopped SKUs", () => {
    assert.strictEqual(resolveOverviewCustomerStoppedProductsSignal(1).tone, "warning");
    assert.strictEqual(resolveOverviewCustomerStoppedProductsSignal(3).tone, "warning");
  });

  it("is danger from four stopped SKUs upward", () => {
    assert.strictEqual(resolveOverviewCustomerStoppedProductsSignal(4).tone, "danger");
    assert.strictEqual(resolveOverviewCustomerStoppedProductsSignal(12).tone, "danger");
  });
});
