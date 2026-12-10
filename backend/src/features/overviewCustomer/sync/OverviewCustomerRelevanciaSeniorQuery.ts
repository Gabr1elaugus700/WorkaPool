import { sqlPool, sqlPoolConnect } from "../../../database/sqlServer";
import type {
  OverviewCustomerRelevanciaSeed,
  OverviewCustomerRelevanciaSeedRow,
} from "./materializeOverviewCustomerRelevancia";

type SeniorRelevanciaRecord = {
  customerCode: number;
  primaryCodRep: number | null;
  revenue12m: number | null;
};

// Full history cut (matches the identity query) for the rep-ranking that elects
// the primaryCodRep, so the grouping key agrees with the identity snapshot.
const DEFAULT_CUTOFF_DATE = "2024-01-01";

/**
 * Dedicated cross-customer seed for the relevância step: one aggregated row per
 * customer with its responsible rep (`primaryCodRep`) and its invoiced revenue
 * over the trailing 12 months. The rep is elected the same way the identity
 * step does — the rep with the most invoiced sales, ties broken by the latest
 * invoice — so a customer buckets into the same portfolio that scopes its read.
 *
 * This is the first Senior query fetching data for ALL customers at once for a
 * cross-customer aggregate; it is intentionally a single scan feeding the
 * in-memory materializer, which does the ranking/Pareto. Not unit-tested (live
 * SQL Server); the seed type is the test boundary.
 */
export class OverviewCustomerRelevanciaSeniorQuery {
  async fetchSeed(): Promise<OverviewCustomerRelevanciaSeed> {
    await sqlPoolConnect;

    const request = sqlPool.request();
    request.input("cutoffDate", DEFAULT_CUTOFF_DATE);
    const result = await request.query<SeniorRelevanciaRecord>(`
      WITH InvoicedLines AS (
        SELECT
          nfv.codcli AS customerCode,
          ped.codven AS codRep,
          nfv.datemi AS invoiceDate,
          (ipv.qtdfat - ipv.qtddev) * ipv.preuni AS lineRevenue
        FROM e140ipv ipv
        INNER JOIN e140nfv nfv
          ON nfv.numnfv = ipv.numnfv
          AND nfv.codemp = ipv.codemp
          AND nfv.codfil = ipv.codfil
          AND nfv.codsnf = ipv.codsnf
        INNER JOIN e120ipd ipd
          ON ipd.codemp = ipv.codemp
          AND ipd.codfil = ipv.codfil
          AND ipd.numped = ipv.numped
          AND ipd.seqipd = ipv.seqipd
        INNER JOIN e120ped ped
          ON ped.codemp = ipd.codemp
          AND ped.codfil = ipd.codfil
          AND ped.numped = ipd.numped
        INNER JOIN e001tns tns
          ON tns.codemp = ipv.codemp
          AND tns.codtns = ipv.tnspro
        WHERE
          ped.numped > 0
          AND nfv.sitnfv = 2
          AND tns.venfat = 'S'
          AND ipv.qtdfat > ipv.qtddev
          AND nfv.datemi >= @cutoffDate
          AND nfv.codcli IS NOT NULL
      ),
      Revenue12m AS (
        SELECT
          il.customerCode,
          SUM(il.lineRevenue) AS revenue12m
        FROM InvoicedLines il
        WHERE il.invoiceDate >= DATEADD(MONTH, -12, CAST(GETDATE() AS DATE))
        GROUP BY il.customerCode
      ),
      RepRanking AS (
        SELECT
          il.customerCode,
          il.codRep,
          ROW_NUMBER() OVER (
            PARTITION BY il.customerCode
            ORDER BY COUNT(*) DESC, MAX(il.invoiceDate) DESC
          ) AS repRank
        FROM InvoicedLines il
        WHERE il.codRep IS NOT NULL
        GROUP BY il.customerCode, il.codRep
      ),
      PrimaryRep AS (
        SELECT customerCode, codRep
        FROM RepRanking
        WHERE repRank = 1
      )
      SELECT
        r12.customerCode AS customerCode,
        pr.codRep AS primaryCodRep,
        r12.revenue12m AS revenue12m
      FROM Revenue12m r12
      LEFT JOIN PrimaryRep pr
        ON pr.customerCode = r12.customerCode
    `);

    return {
      customers: this.mapRows(result.recordset),
    };
  }

  private mapRows(records: SeniorRelevanciaRecord[]): OverviewCustomerRelevanciaSeedRow[] {
    return records
      .filter((record) => Number.isInteger(record.customerCode) && record.customerCode > 0)
      .map((record) => ({
        customerCode: record.customerCode,
        primaryCodRep:
          record.primaryCodRep == null ? null : Number(record.primaryCodRep),
        revenue12m: record.revenue12m == null ? 0 : Number(record.revenue12m),
      }));
  }
}
