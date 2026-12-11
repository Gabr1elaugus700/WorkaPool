import type {
  OverviewCustomerMixGrupoDerivacaoRow,
  OverviewCustomerMixGrupoRow,
  OverviewCustomerMixGruposSnapshot,
} from "./materializeOverviewCustomerMixGrupos";

type GenericRecord = Record<string, unknown>;

export function extractOverviewCustomerMixGruposSnapshot(
  payload: unknown,
): OverviewCustomerMixGruposSnapshot | null {
  if (!isRecord(payload)) {
    return null;
  }

  const direct = parseSnapshot(payload);
  if (direct) {
    return direct;
  }

  const step = payload["mix-grupos"];
  if (isRecord(step)) {
    return parseSnapshot(step);
  }

  return null;
}

function parseSnapshot(source: GenericRecord): OverviewCustomerMixGruposSnapshot | null {
  const customers = source.customers;
  if (!isRecord(customers)) {
    return null;
  }

  const parsed: OverviewCustomerMixGruposSnapshot["customers"] = {};
  for (const [key, value] of Object.entries(customers)) {
    if (!Array.isArray(value)) {
      return null;
    }
    parsed[key] = value.filter(isMixGrupoRow);
  }
  return { customers: parsed };
}

function isMixGrupoRow(value: unknown): value is OverviewCustomerMixGrupoRow {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.groupCode === "string" &&
    typeof value.groupName === "string" &&
    isNumber(value.quantity) &&
    isNumber(value.volume) &&
    isNumber(value.revenue) &&
    isNumber(value.averagePrice) &&
    isNullableNumber(value.marginPercentWeightedByRevenue) &&
    isIsoDateString(value.lastPurchaseAt) &&
    isNumber(value.revenueShare) &&
    isNumber(value.weightedPriceNumerator) &&
    isNumber(value.weightedMarginNumerator) &&
    isNumber(value.weightedMarginDenominator) &&
    Array.isArray(value.derivacoes) &&
    value.derivacoes.every(isMixDerivacaoRow)
  );
}

function isMixDerivacaoRow(
  value: unknown,
): value is OverviewCustomerMixGrupoDerivacaoRow {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.derivationCode === "string" &&
    isNumber(value.quantity) &&
    isNumber(value.volume) &&
    isNumber(value.revenue) &&
    isNumber(value.averagePrice) &&
    isNullableNumber(value.marginPercentWeightedByRevenue) &&
    isIsoDateString(value.lastPurchaseAt) &&
    isNumber(value.revenueShareInGroup) &&
    isNumber(value.weightedPriceNumerator) &&
    isNumber(value.weightedMarginNumerator) &&
    isNumber(value.weightedMarginDenominator)
  );
}

function isIsoDateString(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function isRecord(value: unknown): value is GenericRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isNullableNumber(value: unknown): value is number | null {
  return value === null || isNumber(value);
}
