import type {
  OverviewCustomerRelevancia,
  OverviewCustomerRelevanciaSnapshot,
} from "../models/OverviewCustomerIdentity";

type GenericRecord = Record<string, unknown>;

/**
 * Tolerant reader for the relevância slice of the served snapshot. Accepts a
 * bare `{ customers }` payload, the step-keyed payload (`relevancia-carteira`)
 * and an explicit key, and degrades to `null` when the slice is absent or
 * malformed so the detail read path can fall back to a null relevância instead
 * of throwing.
 */
export function extractOverviewCustomerRelevanciaSnapshot(
  payload: unknown,
): OverviewCustomerRelevanciaSnapshot | null {
  if (!isRecord(payload)) {
    return null;
  }

  const direct = parseSnapshot(payload);
  if (direct) {
    return direct;
  }

  const stepKey = payload["relevancia-carteira"];
  if (isRecord(stepKey)) {
    const parsed = parseSnapshot(stepKey);
    if (parsed) {
      return parsed;
    }
  }

  const explicitStep = payload["overview-customer-relevancia"];
  if (isRecord(explicitStep)) {
    return parseSnapshot(explicitStep);
  }

  return null;
}

function parseSnapshot(source: GenericRecord): OverviewCustomerRelevanciaSnapshot | null {
  const customers = source.customers;
  if (!isRecord(customers)) {
    return null;
  }

  const parsed: OverviewCustomerRelevanciaSnapshot["customers"] = {};
  for (const [key, value] of Object.entries(customers)) {
    if (!isRelevancia(value)) {
      return null;
    }
    parsed[key] = value;
  }
  return { customers: parsed };
}

function isRelevancia(value: unknown): value is OverviewCustomerRelevancia {
  if (!isRecord(value)) {
    return false;
  }
  return isNullableClasse(value.classe) && isNullableNumber(value.percentualCarteira);
}

function isNullableClasse(value: unknown): value is "A" | "B" | "C" | null {
  return value === null || value === "A" || value === "B" || value === "C";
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
