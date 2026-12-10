import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  materializeOverviewCustomerRelevancia,
  type OverviewCustomerRelevanciaSeed,
} from "../../../../../src/features/overviewCustomer/sync/materializeOverviewCustomerRelevancia";

describe("materializeOverviewCustomerRelevancia", () => {
  it("assigns A/B/C by cumulative Pareto over the rep's 12m revenue", () => {
    // Rep 10, portfolio total = 100. Classified by the cumulative share of the
    // customers ranked ABOVE each one (its predecessors):
    //   predecessors < 80%  -> A ; < 95% -> B ; otherwise C.
    const seed: OverviewCustomerRelevanciaSeed = {
      customers: [
        { customerCode: 1001, primaryCodRep: 10, revenue12m: 50 },
        { customerCode: 1002, primaryCodRep: 10, revenue12m: 30 },
        { customerCode: 1003, primaryCodRep: 10, revenue12m: 15 },
        { customerCode: 1004, primaryCodRep: 10, revenue12m: 4 },
        { customerCode: 1005, primaryCodRep: 10, revenue12m: 1 },
      ],
    };

    const snapshot = materializeOverviewCustomerRelevancia(seed);

    // 1001: predecessors 0%   -> A, 50% of portfolio
    assert.deepStrictEqual(snapshot.customers["1001"], {
      classe: "A",
      percentualCarteira: 50,
    });
    // 1002: predecessors 50%  -> A
    assert.deepStrictEqual(snapshot.customers["1002"], {
      classe: "A",
      percentualCarteira: 30,
    });
    // 1003: predecessors 80%  -> crosses the 80% boundary -> B
    assert.deepStrictEqual(snapshot.customers["1003"], {
      classe: "B",
      percentualCarteira: 15,
    });
    // 1004: predecessors 95%  -> crosses the 95% boundary -> C
    assert.deepStrictEqual(snapshot.customers["1004"], {
      classe: "C",
      percentualCarteira: 4,
    });
    // 1005: predecessors 99%  -> C
    assert.deepStrictEqual(snapshot.customers["1005"], {
      classe: "C",
      percentualCarteira: 1,
    });
  });

  it("breaks revenue ties by customerCode ascending (stable, input-order independent)", () => {
    // Rep 40, total = 100. 4002 and 4003 are tied at revenue 10 but straddle the
    // 80% boundary: the lower customerCode (4002) ranks first and stays A, 4003
    // falls to B. Fed in reverse order to prove the tie-break is by code, not
    // by input order.
    const seed: OverviewCustomerRelevanciaSeed = {
      customers: [
        { customerCode: 4004, primaryCodRep: 40, revenue12m: 1 },
        { customerCode: 4003, primaryCodRep: 40, revenue12m: 10 },
        { customerCode: 4002, primaryCodRep: 40, revenue12m: 10 },
        { customerCode: 4001, primaryCodRep: 40, revenue12m: 79 },
      ],
    };

    const snapshot = materializeOverviewCustomerRelevancia(seed);

    assert.strictEqual(snapshot.customers["4001"].classe, "A"); // predecessors 0%
    assert.strictEqual(snapshot.customers["4002"].classe, "A"); // predecessors 79%
    assert.strictEqual(snapshot.customers["4003"].classe, "B"); // predecessors 89%
    assert.strictEqual(snapshot.customers["4004"].classe, "C"); // predecessors 99%
    assert.strictEqual(snapshot.customers["4002"].percentualCarteira, 10);
    assert.strictEqual(snapshot.customers["4003"].percentualCarteira, 10);
  });

  it("classifies a single-customer rep as A at 100% of the portfolio", () => {
    const seed: OverviewCustomerRelevanciaSeed = {
      customers: [{ customerCode: 5001, primaryCodRep: 50, revenue12m: 1234.56 }],
    };

    const snapshot = materializeOverviewCustomerRelevancia(seed);

    assert.deepStrictEqual(snapshot.customers["5001"], {
      classe: "A",
      percentualCarteira: 100,
    });
  });

  it("keeps a dominant customer (>80% alone) in class A", () => {
    const seed: OverviewCustomerRelevanciaSeed = {
      customers: [
        { customerCode: 8001, primaryCodRep: 80, revenue12m: 85 },
        { customerCode: 8002, primaryCodRep: 80, revenue12m: 15 },
      ],
    };

    const snapshot = materializeOverviewCustomerRelevancia(seed);

    assert.strictEqual(snapshot.customers["8001"].classe, "A");
    assert.strictEqual(snapshot.customers["8001"].percentualCarteira, 85);
    assert.strictEqual(snapshot.customers["8002"].classe, "B");
  });

  it("returns null relevância for a rep whose whole portfolio has zero revenue", () => {
    const seed: OverviewCustomerRelevanciaSeed = {
      customers: [
        { customerCode: 6001, primaryCodRep: 60, revenue12m: 0 },
        { customerCode: 6002, primaryCodRep: 60, revenue12m: 0 },
      ],
    };

    const snapshot = materializeOverviewCustomerRelevancia(seed);

    assert.deepStrictEqual(snapshot.customers["6001"], {
      classe: null,
      percentualCarteira: null,
    });
    assert.deepStrictEqual(snapshot.customers["6002"], {
      classe: null,
      percentualCarteira: null,
    });
  });

  it("returns null relevância for customers without a primaryCodRep", () => {
    const seed: OverviewCustomerRelevanciaSeed = {
      customers: [{ customerCode: 7001, primaryCodRep: null, revenue12m: 500 }],
    };

    const snapshot = materializeOverviewCustomerRelevancia(seed);

    assert.deepStrictEqual(snapshot.customers["7001"], {
      classe: null,
      percentualCarteira: null,
    });
  });

  it("scopes ABC per rep so portfolios never mix across reps", () => {
    const seed: OverviewCustomerRelevanciaSeed = {
      customers: [
        { customerCode: 1001, primaryCodRep: 10, revenue12m: 90 },
        { customerCode: 1002, primaryCodRep: 10, revenue12m: 10 },
        { customerCode: 2001, primaryCodRep: 20, revenue12m: 50 },
        { customerCode: 2002, primaryCodRep: 20, revenue12m: 50 },
      ],
    };

    const snapshot = materializeOverviewCustomerRelevancia(seed);

    // Rep 10 portfolio total 100 -> 1001 is 90%
    assert.strictEqual(snapshot.customers["1001"].percentualCarteira, 90);
    // Rep 20 portfolio total 100 -> each is 50% and both A (predecessors 0% / 50%)
    assert.strictEqual(snapshot.customers["2001"].percentualCarteira, 50);
    assert.strictEqual(snapshot.customers["2002"].percentualCarteira, 50);
    assert.strictEqual(snapshot.customers["2001"].classe, "A");
    assert.strictEqual(snapshot.customers["2002"].classe, "A");
  });
});
