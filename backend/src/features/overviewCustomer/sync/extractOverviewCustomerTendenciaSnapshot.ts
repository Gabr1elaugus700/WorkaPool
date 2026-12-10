import type {
  OverviewCustomerTendencia,
  OverviewCustomerTendenciaLabel,
  OverviewCustomerTendenciaSnapshot,
} from "../models/OverviewCustomerIdentity";

type GenericRecord = Record<string, unknown>;

const TENDENCIA_LABELS: readonly OverviewCustomerTendenciaLabel[] = [
  "subindo",
  "estavel",
  "caindo",
];

/**
 * Tolerant reader for the tendência snapshot slice. Accepts a bare
 * `{ customers }` payload, the legacy step key, and the explicit step key, and
 * returns `null` when no valid slice is present so the use-case can degrade to
 * a neutral default rather than throwing (mirrors the purchased-products
 * extractor).
 */
export function extractOverviewCustomerTendenciaSnapshot(
  payload: unknown,
): OverviewCustomerTendenciaSnapshot | null {
  if (!isRecord(payload)) {
    return null;
  }

  const direct = parseSnapshot(payload);
  if (direct) {
    return direct;
  }

  const legacyStep = payload["tendencia-12m"];
  if (isRecord(legacyStep)) {
    const parsed = parseSnapshot(legacyStep);
    if (parsed) {
      return parsed;
    }
  }

  const explicitStep = payload["overview-customer-tendencia"];
  if (isRecord(explicitStep)) {
    return parseSnapshot(explicitStep);
  }

  return null;
}

function parseSnapshot(source: GenericRecord): OverviewCustomerTendenciaSnapshot | null {
  const customers = source.customers;
  if (!isRecord(customers)) {
    return null;
  }

  const parsed: Record<string, OverviewCustomerTendencia> = {};
  for (const [key, value] of Object.entries(customers)) {
    if (!isTendencia(value)) {
      continue;
    }
    parsed[key] = {
      pct: value.pct,
      label: value.label,
      series12m: value.series12m.filter(isNumber),
    };
  }

  return { customers: parsed };
}

function isTendencia(value: unknown): value is OverviewCustomerTendencia {
  if (!isRecord(value)) {
    return false;
  }

  return (
    isNullableNumber(value.pct) &&
    isTendenciaLabel(value.label) &&
    Array.isArray(value.series12m) &&
    value.series12m.every(isNumber)
  );
}

function isTendenciaLabel(value: unknown): value is OverviewCustomerTendenciaLabel {
  return (
    typeof value === "string" &&
    TENDENCIA_LABELS.includes(value as OverviewCustomerTendenciaLabel)
  );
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
