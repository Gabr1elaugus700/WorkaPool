const HALF_VOLUME_PRODUCT_CODE = "101072";
const CUTOFF_DATE = "2024-01-01";
const OUTROS_GRUPO_CODIGO = "OUTROS";
const OUTROS_GRUPO_DESCRICAO = "OUTROS PRODUTOS";

export type OverviewCustomerMixGruposLine = {
  customerCode: number;
  orderId: number;
  issuedAt: string;
  productCode: string;
  // Group comes from the Senior LEFT JOIN on poolbi.dbo.grppro; a null/empty
  // code means the codpro has no group registered and falls into OUTROS.
  groupCode: string | null;
  groupName: string | null;
  // codder (VARCHAR, "25" != "25C"). Carried per line and aggregated into the
  // derivação level (WOR-104); a null/empty codder keeps the empty string as
  // its identity on the wire.
  derivationCode: string;
  quantityInvoiced: number;
  quantityReturned: number;
  unitPrice: number;
  lineMarginPercent: number | null;
};

export type OverviewCustomerMixGruposSeed = {
  lines: OverviewCustomerMixGruposLine[];
};

// One derivação (embalagem) row per (codgrp, codder), nested under its group
// row. Populated from the per-line codder aggregation (WOR-104/105).
export type OverviewCustomerMixGrupoDerivacaoRow = {
  derivationCode: string;
  quantity: number;
  volume: number;
  revenue: number;
  averagePrice: number;
  marginPercentWeightedByRevenue: number | null;
  lastPurchaseAt: string;
  revenueShareInGroup: number;
  weightedPriceNumerator: number;
  weightedMarginNumerator: number;
  weightedMarginDenominator: number;
};

export type OverviewCustomerMixGrupoRow = {
  groupCode: string;
  groupName: string;
  quantity: number;
  volume: number;
  revenue: number;
  averagePrice: number;
  marginPercentWeightedByRevenue: number | null;
  lastPurchaseAt: string;
  revenueShare: number;
  // Component sums kept so the group can be re-aggregated from its derivações
  // later (WOR-104): Σvolume/Σrevenue are the fields above; these are the two
  // weighted numerators plus the revenue base that carried a margin.
  weightedPriceNumerator: number;
  weightedMarginNumerator: number;
  weightedMarginDenominator: number;
  derivacoes: OverviewCustomerMixGrupoDerivacaoRow[];
};

export type OverviewCustomerMixGruposSnapshot = {
  customers: Record<string, OverviewCustomerMixGrupoRow[]>;
};

type DerivationAccumulator = {
  derivationCode: string;
  quantity: number;
  volume: number;
  revenue: number;
  weightedPriceNumerator: number;
  weightedMarginNumerator: number;
  weightedMarginDenominator: number;
  lastPurchaseAt: string;
};

type GroupAccumulator = {
  groupCode: string;
  groupName: string;
  // The group is aggregated per (codgrp, codder); its totals are re-derived
  // from these derivação component sums so group and derivações stay consistent.
  derivations: Map<string, DerivationAccumulator>;
};

type CustomerAccumulator = {
  totalRevenue: number;
  groups: Map<string, GroupAccumulator>;
};

export function materializeOverviewCustomerMixGrupos(
  seed: OverviewCustomerMixGruposSeed,
): OverviewCustomerMixGruposSnapshot {
  const byCustomer = new Map<number, CustomerAccumulator>();

  for (const line of seed.lines) {
    if (!isValidLine(line) || line.issuedAt < CUTOFF_DATE) {
      continue;
    }

    const netQuantity = line.quantityInvoiced - line.quantityReturned;
    if (!Number.isFinite(netQuantity) || netQuantity <= 0) {
      continue;
    }

    const revenue = netQuantity * line.unitPrice;
    if (!Number.isFinite(revenue) || revenue <= 0) {
      continue;
    }

    const volume =
      line.productCode === HALF_VOLUME_PRODUCT_CODE ? netQuantity / 2 : netQuantity;

    const groupCode = resolveGroupCode(line.groupCode);
    const groupName = resolveGroupName(line.groupCode, line.groupName);

    const customer = getOrCreateCustomer(byCustomer, line.customerCode);
    customer.totalRevenue += revenue;
    const group = getOrCreateGroup(customer.groups, groupCode, groupName);
    const derivation = getOrCreateDerivation(
      group.derivations,
      line.derivationCode,
      line.issuedAt,
    );

    derivation.quantity += netQuantity;
    derivation.volume += volume;
    derivation.revenue += revenue;
    derivation.weightedPriceNumerator += line.unitPrice * volume;
    derivation.lastPurchaseAt = maxDate(derivation.lastPurchaseAt, line.issuedAt);

    if (line.lineMarginPercent !== null && Number.isFinite(line.lineMarginPercent)) {
      derivation.weightedMarginNumerator += revenue * line.lineMarginPercent;
      derivation.weightedMarginDenominator += revenue;
    }
  }

  const customers: OverviewCustomerMixGruposSnapshot["customers"] = {};
  for (const [customerCode, customer] of byCustomer.entries()) {
    if (customer.totalRevenue <= 0) {
      continue;
    }

    const rows = Array.from(customer.groups.values())
      .map((group) => buildGroupRow(group, customer.totalRevenue))
      .filter((row): row is OverviewCustomerMixGrupoRow => row !== null);

    rows.sort(compareGroupRows);
    if (rows.length > 0) {
      customers[String(customerCode)] = rows;
    }
  }

  return { customers };
}

function resolveGroupCode(rawGroupCode: string | null): string {
  if (typeof rawGroupCode === "string" && rawGroupCode.trim().length > 0) {
    return rawGroupCode;
  }
  return OUTROS_GRUPO_CODIGO;
}

function resolveGroupName(rawGroupCode: string | null, rawGroupName: string | null): string {
  if (typeof rawGroupCode !== "string" || rawGroupCode.trim().length === 0) {
    return OUTROS_GRUPO_DESCRICAO;
  }
  if (typeof rawGroupName === "string" && rawGroupName.trim().length > 0) {
    return rawGroupName;
  }
  return rawGroupCode;
}

function getOrCreateCustomer(
  acc: Map<number, CustomerAccumulator>,
  customerCode: number,
): CustomerAccumulator {
  const existing = acc.get(customerCode);
  if (existing) {
    return existing;
  }
  const created: CustomerAccumulator = { totalRevenue: 0, groups: new Map() };
  acc.set(customerCode, created);
  return created;
}

function getOrCreateGroup(
  groups: Map<string, GroupAccumulator>,
  groupCode: string,
  groupName: string,
): GroupAccumulator {
  const existing = groups.get(groupCode);
  if (existing) {
    return existing;
  }
  const created: GroupAccumulator = {
    groupCode,
    groupName,
    derivations: new Map(),
  };
  groups.set(groupCode, created);
  return created;
}

function getOrCreateDerivation(
  derivations: Map<string, DerivationAccumulator>,
  derivationCode: string,
  issuedAt: string,
): DerivationAccumulator {
  const existing = derivations.get(derivationCode);
  if (existing) {
    return existing;
  }
  const created: DerivationAccumulator = {
    derivationCode,
    quantity: 0,
    volume: 0,
    revenue: 0,
    weightedPriceNumerator: 0,
    weightedMarginNumerator: 0,
    weightedMarginDenominator: 0,
    lastPurchaseAt: issuedAt,
  };
  derivations.set(derivationCode, created);
  return created;
}

// Re-derives the group's totals and weighted sums from its derivações so the
// two levels stay consistent, and attaches the derivação rows (revenue desc).
// Returns null when the group carries no positive volume/revenue.
function buildGroupRow(
  group: GroupAccumulator,
  customerTotalRevenue: number,
): OverviewCustomerMixGrupoRow | null {
  const derivationAccumulators = Array.from(group.derivations.values()).filter(
    (derivation) => derivation.volume > 0 && derivation.revenue > 0,
  );

  let quantity = 0;
  let volume = 0;
  let revenue = 0;
  let weightedPriceNumerator = 0;
  let weightedMarginNumerator = 0;
  let weightedMarginDenominator = 0;
  let lastPurchaseAt = "";
  for (const derivation of derivationAccumulators) {
    quantity += derivation.quantity;
    volume += derivation.volume;
    revenue += derivation.revenue;
    weightedPriceNumerator += derivation.weightedPriceNumerator;
    weightedMarginNumerator += derivation.weightedMarginNumerator;
    weightedMarginDenominator += derivation.weightedMarginDenominator;
    lastPurchaseAt = maxDate(lastPurchaseAt, derivation.lastPurchaseAt);
  }

  if (volume <= 0 || revenue <= 0) {
    return null;
  }

  const derivacoes = derivationAccumulators
    .map((derivation): OverviewCustomerMixGrupoDerivacaoRow => {
      const weightedMargin =
        derivation.weightedMarginDenominator > 0
          ? derivation.weightedMarginNumerator / derivation.weightedMarginDenominator
          : null;
      return {
        derivationCode: derivation.derivationCode,
        quantity: round2(derivation.quantity),
        volume: round2(derivation.volume),
        revenue: round2(derivation.revenue),
        averagePrice: round2(derivation.weightedPriceNumerator / derivation.volume),
        marginPercentWeightedByRevenue:
          weightedMargin === null ? null : round2(weightedMargin),
        lastPurchaseAt: derivation.lastPurchaseAt,
        revenueShareInGroup: round2((derivation.revenue / revenue) * 100),
        weightedPriceNumerator: round2(derivation.weightedPriceNumerator),
        weightedMarginNumerator: round2(derivation.weightedMarginNumerator),
        weightedMarginDenominator: round2(derivation.weightedMarginDenominator),
      };
    })
    .sort(compareDerivationRows);

  const groupWeightedMargin =
    weightedMarginDenominator > 0
      ? weightedMarginNumerator / weightedMarginDenominator
      : null;

  return {
    groupCode: group.groupCode,
    groupName: group.groupName,
    quantity: round2(quantity),
    volume: round2(volume),
    revenue: round2(revenue),
    averagePrice: round2(weightedPriceNumerator / volume),
    marginPercentWeightedByRevenue:
      groupWeightedMargin === null ? null : round2(groupWeightedMargin),
    lastPurchaseAt,
    revenueShare: round2((revenue / customerTotalRevenue) * 100),
    weightedPriceNumerator: round2(weightedPriceNumerator),
    weightedMarginNumerator: round2(weightedMarginNumerator),
    weightedMarginDenominator: round2(weightedMarginDenominator),
    derivacoes,
  };
}

function compareDerivationRows(
  left: OverviewCustomerMixGrupoDerivacaoRow,
  right: OverviewCustomerMixGrupoDerivacaoRow,
): number {
  if (left.revenue !== right.revenue) {
    return right.revenue - left.revenue;
  }
  return left.derivationCode.localeCompare(right.derivationCode);
}

function compareGroupRows(
  left: OverviewCustomerMixGrupoRow,
  right: OverviewCustomerMixGrupoRow,
): number {
  const leftIsOutros = left.groupCode === OUTROS_GRUPO_CODIGO;
  const rightIsOutros = right.groupCode === OUTROS_GRUPO_CODIGO;
  if (leftIsOutros !== rightIsOutros) {
    return leftIsOutros ? 1 : -1;
  }
  if (left.revenue !== right.revenue) {
    return right.revenue - left.revenue;
  }
  return left.groupCode.localeCompare(right.groupCode);
}

function maxDate(left: string, right: string): string {
  return left >= right ? left : right;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function isValidLine(line: OverviewCustomerMixGruposLine): boolean {
  return (
    Number.isInteger(line.customerCode) &&
    line.customerCode > 0 &&
    Number.isInteger(line.orderId) &&
    line.orderId > 0 &&
    typeof line.productCode === "string" &&
    line.productCode.length > 0 &&
    isIsoDateString(line.issuedAt) &&
    Number.isFinite(line.quantityInvoiced) &&
    Number.isFinite(line.quantityReturned) &&
    Number.isFinite(line.unitPrice)
  );
}

function isIsoDateString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  return !Number.isNaN(Date.parse(`${value}T00:00:00.000Z`));
}
