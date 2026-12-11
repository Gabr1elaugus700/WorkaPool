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
  // codder (VARCHAR, "25" != "25C"). Selected and carried per line, but the
  // derivação level is only aggregated in WOR-104 — unused here.
  derivationCode: string;
  quantityInvoiced: number;
  quantityReturned: number;
  unitPrice: number;
  lineMarginPercent: number | null;
};

export type OverviewCustomerMixGruposSeed = {
  lines: OverviewCustomerMixGruposLine[];
};

// WOR-104 will populate this per (codgrp, codder). Kept on the group row now so
// the snapshot shape is stable across tickets.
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

type GroupAccumulator = {
  groupCode: string;
  groupName: string;
  quantity: number;
  volume: number;
  revenue: number;
  weightedPriceNumerator: number;
  weightedMarginNumerator: number;
  weightedMarginDenominator: number;
  lastPurchaseAt: string;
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
    const group = getOrCreateGroup(customer.groups, groupCode, groupName, line.issuedAt);

    group.quantity += netQuantity;
    group.volume += volume;
    group.revenue += revenue;
    group.weightedPriceNumerator += line.unitPrice * volume;
    group.lastPurchaseAt = maxDate(group.lastPurchaseAt, line.issuedAt);

    if (line.lineMarginPercent !== null && Number.isFinite(line.lineMarginPercent)) {
      group.weightedMarginNumerator += revenue * line.lineMarginPercent;
      group.weightedMarginDenominator += revenue;
    }
  }

  const customers: OverviewCustomerMixGruposSnapshot["customers"] = {};
  for (const [customerCode, customer] of byCustomer.entries()) {
    if (customer.totalRevenue <= 0) {
      continue;
    }

    const rows = Array.from(customer.groups.values())
      .filter((group) => group.volume > 0 && group.revenue > 0)
      .map((group): OverviewCustomerMixGrupoRow => {
        const weightedMargin =
          group.weightedMarginDenominator > 0
            ? group.weightedMarginNumerator / group.weightedMarginDenominator
            : null;
        return {
          groupCode: group.groupCode,
          groupName: group.groupName,
          quantity: round2(group.quantity),
          volume: round2(group.volume),
          revenue: round2(group.revenue),
          averagePrice: round2(group.weightedPriceNumerator / group.volume),
          marginPercentWeightedByRevenue:
            weightedMargin === null ? null : round2(weightedMargin),
          lastPurchaseAt: group.lastPurchaseAt,
          revenueShare: round2((group.revenue / customer.totalRevenue) * 100),
          weightedPriceNumerator: round2(group.weightedPriceNumerator),
          weightedMarginNumerator: round2(group.weightedMarginNumerator),
          weightedMarginDenominator: round2(group.weightedMarginDenominator),
          derivacoes: [],
        };
      });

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
  issuedAt: string,
): GroupAccumulator {
  const existing = groups.get(groupCode);
  if (existing) {
    return existing;
  }
  const created: GroupAccumulator = {
    groupCode,
    groupName,
    quantity: 0,
    volume: 0,
    revenue: 0,
    weightedPriceNumerator: 0,
    weightedMarginNumerator: 0,
    weightedMarginDenominator: 0,
    lastPurchaseAt: issuedAt,
  };
  groups.set(groupCode, created);
  return created;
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
