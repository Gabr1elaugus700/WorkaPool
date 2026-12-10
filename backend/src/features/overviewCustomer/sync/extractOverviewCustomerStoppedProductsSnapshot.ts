import type {
  OverviewCustomerStoppedProduct,
  OverviewCustomerStoppedProductsSnapshot,
} from "../models/OverviewCustomerIdentity";

type GenericRecord = Record<string, unknown>;

export function extractOverviewCustomerStoppedProductsSnapshot(
  payload: unknown,
): OverviewCustomerStoppedProductsSnapshot | null {
  if (!isRecord(payload)) {
    return null;
  }

  const direct = parseSnapshot(payload);
  if (direct) {
    return direct;
  }

  const legacyStep = payload["produtos-parados"];
  if (isRecord(legacyStep)) {
    const parsed = parseSnapshot(legacyStep);
    if (parsed) {
      return parsed;
    }
  }

  const explicitStep = payload["overview-customer-stopped-products"];
  if (isRecord(explicitStep)) {
    return parseSnapshot(explicitStep);
  }

  return null;
}

function parseSnapshot(source: GenericRecord): OverviewCustomerStoppedProductsSnapshot | null {
  const customers = source.customers;
  if (!isRecord(customers)) {
    return null;
  }

  const parsed: OverviewCustomerStoppedProductsSnapshot["customers"] = {};
  for (const [key, value] of Object.entries(customers)) {
    if (!Array.isArray(value)) {
      return null;
    }
    parsed[key] = value.filter(isStoppedProduct);
  }
  return { customers: parsed };
}

function isStoppedProduct(value: unknown): value is OverviewCustomerStoppedProduct {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.productCode === "string" &&
    typeof value.productName === "string" &&
    isNumber(value.faturamentoHistorico) &&
    isNumber(value.cicloSku) &&
    isNumber(value.diasParado) &&
    isIsoDateString(value.ultimaCompra)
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
