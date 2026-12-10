import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resolveOverviewCustomerRecenciaSignal } from "./overviewCustomerRecencia.utils";

describe("resolveOverviewCustomerRecenciaSignal", () => {
  it("is success when the gap is within the customer's ciclo", () => {
    const signal = resolveOverviewCustomerRecenciaSignal(20, 30);
    assert.strictEqual(signal.tone, "success");
  });

  it("is success exactly at one ciclo", () => {
    const signal = resolveOverviewCustomerRecenciaSignal(30, 30);
    assert.strictEqual(signal.tone, "success");
  });

  it("is warning between one and two ciclos", () => {
    const signal = resolveOverviewCustomerRecenciaSignal(45, 30);
    assert.strictEqual(signal.tone, "warning");
  });

  it("is warning exactly at two ciclos", () => {
    const signal = resolveOverviewCustomerRecenciaSignal(60, 30);
    assert.strictEqual(signal.tone, "warning");
  });

  it("is danger beyond two ciclos", () => {
    const signal = resolveOverviewCustomerRecenciaSignal(61, 30);
    assert.strictEqual(signal.tone, "danger");
  });

  it("is neutral when days since last purchase is unknown", () => {
    const signal = resolveOverviewCustomerRecenciaSignal(null, 30);
    assert.strictEqual(signal.tone, "neutral");
  });

  it("is neutral when the ciclo is unknown or not positive", () => {
    assert.strictEqual(
      resolveOverviewCustomerRecenciaSignal(10, null).tone,
      "neutral",
    );
    assert.strictEqual(
      resolveOverviewCustomerRecenciaSignal(10, 0).tone,
      "neutral",
    );
  });
});
