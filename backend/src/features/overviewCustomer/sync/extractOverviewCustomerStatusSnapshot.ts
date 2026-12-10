import type {
  OverviewCustomerStatus,
  OverviewCustomerStatusEstado,
  OverviewCustomerStatusSnapshot,
  OverviewCustomerStatusTone,
} from "../models/OverviewCustomerIdentity";

type GenericRecord = Record<string, unknown>;

const STATUS_ESTADOS: readonly OverviewCustomerStatusEstado[] = [
  "ativo",
  "estavel",
  "atencao",
  "risco",
];

const STATUS_TONES: readonly OverviewCustomerStatusTone[] = [
  "success",
  "neutral",
  "warning",
  "danger",
];

/**
 * Tolerant reader for the status slice of the served snapshot. Accepts a bare
 * `{ customers }` payload, the step-keyed payload (`status-cliente`) and an
 * explicit key, and degrades to `null` when the slice is absent or malformed so
 * the detail read path can fall back to a neutral default instead of throwing
 * (mirrors the relevância/tendência extractors).
 */
export function extractOverviewCustomerStatusSnapshot(
  payload: unknown,
): OverviewCustomerStatusSnapshot | null {
  if (!isRecord(payload)) {
    return null;
  }

  const direct = parseSnapshot(payload);
  if (direct) {
    return direct;
  }

  const stepKey = payload["status-cliente"];
  if (isRecord(stepKey)) {
    const parsed = parseSnapshot(stepKey);
    if (parsed) {
      return parsed;
    }
  }

  const explicitStep = payload["overview-customer-status"];
  if (isRecord(explicitStep)) {
    return parseSnapshot(explicitStep);
  }

  return null;
}

function parseSnapshot(source: GenericRecord): OverviewCustomerStatusSnapshot | null {
  const customers = source.customers;
  if (!isRecord(customers)) {
    return null;
  }

  const parsed: OverviewCustomerStatusSnapshot["customers"] = {};
  for (const [key, value] of Object.entries(customers)) {
    if (!isStatus(value)) {
      return null;
    }
    parsed[key] = value;
  }
  return { customers: parsed };
}

function isStatus(value: unknown): value is OverviewCustomerStatus {
  if (!isRecord(value)) {
    return false;
  }
  return (
    isEstado(value.estado) &&
    isTone(value.tone) &&
    typeof value.label === "string"
  );
}

function isEstado(value: unknown): value is OverviewCustomerStatusEstado {
  return (
    typeof value === "string" &&
    STATUS_ESTADOS.includes(value as OverviewCustomerStatusEstado)
  );
}

function isTone(value: unknown): value is OverviewCustomerStatusTone {
  return (
    typeof value === "string" &&
    STATUS_TONES.includes(value as OverviewCustomerStatusTone)
  );
}

function isRecord(value: unknown): value is GenericRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
