import type {
  OverviewCustomerCommercialSummarySnapshot,
  OverviewCustomerStatus,
  OverviewCustomerStatusEstado,
  OverviewCustomerStatusSnapshot,
  OverviewCustomerStatusTone,
  OverviewCustomerTendenciaLabel,
  OverviewCustomerTendenciaSnapshot,
} from "../models/OverviewCustomerIdentity";

/**
 * Inputs for the status derivation. Both are OUTPUTS of existing materializers
 * (`materializeOverviewCustomerTendencia` and
 * `materializeOverviewCustomerCommercialSummary`): the status step runs those
 * two materializers on seeds it fetches itself and feeds their snapshots here.
 * The `status-cliente` step fetches its OWN monthly-revenue and
 * commercial-summary seeds (independent Senior queries) and runs those
 * materializers again — it does NOT read the already-materialized
 * tendência/recência snapshots. So agreement with the tendência and recência
 * the UI shows holds only WITHIN a single sync run, because both derivations
 * start from the same Senior source data in that run — not from any cross-step
 * read (see MAP RISK #2: sync steps are independent).
 */
export type OverviewCustomerStatusSeed = {
  tendencia: OverviewCustomerTendenciaSnapshot;
  commercialSummary: OverviewCustomerCommercialSummarySnapshot;
};

const STATUS_PRESENTATION: Record<
  OverviewCustomerStatusEstado,
  { tone: OverviewCustomerStatusTone; label: string }
> = {
  ativo: { tone: "success", label: "Ativo/saudável" },
  estavel: { tone: "neutral", label: "Estável" },
  atencao: { tone: "warning", label: "Em atenção" },
  risco: { tone: "danger", label: "Em risco" },
};

/**
 * Status do cliente — the 4-state verdict (WOR-96). For every customer present
 * in either input snapshot it reads the tendência label (source of truth for
 * ≥estável vs caindo) and the recência (`daysSinceLastPurchase`) against the
 * client's own ciclo (`purchaseFrequencyDays`), and emits `{ estado, tone,
 * label }` keyed by customer code.
 */
export function materializeOverviewCustomerStatus(
  seed: OverviewCustomerStatusSeed,
): OverviewCustomerStatusSnapshot {
  const codes = new Set<string>([
    ...Object.keys(seed.commercialSummary.customers),
    ...Object.keys(seed.tendencia.customers),
  ]);

  const customers: Record<string, OverviewCustomerStatus> = {};
  for (const code of codes) {
    const label = seed.tendencia.customers[code]?.label ?? "estavel";
    const summary = seed.commercialSummary.customers[code];
    const recencia = summary?.daysSinceLastPurchase ?? null;
    const ciclo = summary?.purchaseFrequencyDays ?? null;

    const estado = deriveStatusEstado(label, recencia, ciclo);
    customers[code] = { estado, ...STATUS_PRESENTATION[estado] };
  }

  return { customers };
}

/**
 * Deterministic precedence — the four spec conditions overlap, so evaluate
 * most-severe-first and let the first match win:
 *   (a) Em risco       if caindo AND recência  >  2× ciclo
 *   (b) Em atenção     if caindo OR (ciclo < recência <= 2× ciclo)
 *   (c) Ativo/saudável if (subindo|estável) AND recência <= ciclo
 *   (d) Estável        otherwise (neutral resting state)
 *
 * Boundary handling (tested): recência == ciclo lands on the saudável side
 * (the `<= ciclo` in (c)); recência == 2× ciclo lands on the atenção side (the
 * `<= 2× ciclo` in (b), and (a) only fires strictly beyond it).
 *
 * Missing data (no purchases -> recência null; no ciclo -> ciclo null/≤0)
 * degrades to the neutral default (Estável): there is no cycle to measure
 * recência against.
 */
function deriveStatusEstado(
  label: OverviewCustomerTendenciaLabel,
  recencia: number | null,
  ciclo: number | null,
): OverviewCustomerStatusEstado {
  if (recencia === null || ciclo === null || ciclo <= 0) {
    return "estavel";
  }

  const caindo = label === "caindo";

  // (a) Em risco.
  if (caindo && recencia > 2 * ciclo) {
    return "risco";
  }

  // (b) Em atenção.
  if (caindo || (recencia > ciclo && recencia <= 2 * ciclo)) {
    return "atencao";
  }

  // (c) Ativo/saudável.
  if ((label === "subindo" || label === "estavel") && recencia <= ciclo) {
    return "ativo";
  }

  // (d) Estável (remaining neutral case).
  return "estavel";
}
