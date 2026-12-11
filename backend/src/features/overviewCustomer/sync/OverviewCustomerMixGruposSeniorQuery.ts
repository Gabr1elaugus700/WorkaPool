import { sqlPool, sqlPoolConnect } from "../../../database/sqlServer";
import type {
  OverviewCustomerMixGruposLine,
  OverviewCustomerMixGruposSeed,
} from "./materializeOverviewCustomerMixGrupos";

type SeniorMixGruposRecord = {
  customerCode: number;
  orderId: number;
  issuedAt: string | null;
  productCode: string | number | null;
  groupCode: string | number | null;
  groupName: string | null;
  derivationCode: string | number | null;
  quantityInvoiced: number;
  quantityReturned: number;
  unitPrice: number;
  lineMarginPercent: number | null;
};

const DEFAULT_CUTOFF_DATE = "2024-01-01";

export class OverviewCustomerMixGruposSeniorQuery {
  async fetchSeed(): Promise<Pick<OverviewCustomerMixGruposSeed, "lines">> {
    await sqlPoolConnect;

    const request = sqlPool.request();
    request.input("cutoffDate", DEFAULT_CUTOFF_DATE);
    // Deliberate divergence from the wins-by-group step: the group comes from a
    // LEFT JOIN on poolbi.dbo.grppro here, in the Senior query, NOT from the
    // produto_grupo_map mirror. The seed therefore already carries codgrp/desgrp
    // (and codder) per sale line, so the materializer stays pure (seed -> snapshot).
    const result = await request.query<SeniorMixGruposRecord>(`
      SELECT
        nfv.codcli AS customerCode,
        ipv.numped AS orderId,
        CONVERT(VARCHAR(10), nfv.datemi, 23) AS issuedAt,
        CAST(ipv.codpro AS VARCHAR(32)) AS productCode,
        grp.codgrp AS groupCode,
        grp.desgrp AS groupName,
        CAST(ipv.codder AS VARCHAR(32)) AS derivationCode,
        ipv.qtdfat AS quantityInvoiced,
        ipv.qtddev AS quantityReturned,
        ipv.preuni AS unitPrice,
        ipd.usu_mgmluc AS lineMarginPercent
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
      LEFT JOIN poolbi.dbo.grppro grp
        ON grp.codpro = ipv.codpro
      WHERE
        ped.numped > 0
        AND nfv.sitnfv = 2
        AND tns.venfat = 'S'
        AND ipv.qtdfat > ipv.qtddev
        AND nfv.datemi >= @cutoffDate
        AND nfv.codcli IS NOT NULL
    `);

    return {
      lines: this.mapRows(result.recordset),
    };
  }

  private mapRows(records: SeniorMixGruposRecord[]): OverviewCustomerMixGruposLine[] {
    return records
      .filter(
        (record) =>
          Number.isInteger(record.customerCode) &&
          record.customerCode > 0 &&
          Number.isInteger(record.orderId) &&
          record.orderId > 0 &&
          typeof record.issuedAt === "string" &&
          record.issuedAt.length === 10 &&
          record.productCode !== null,
      )
      .map((record) => ({
        customerCode: record.customerCode,
        orderId: record.orderId,
        issuedAt: record.issuedAt as string,
        productCode: String(record.productCode),
        groupCode:
          record.groupCode === null || record.groupCode === undefined
            ? null
            : String(record.groupCode),
        groupName:
          record.groupName === null || record.groupName === undefined
            ? null
            : String(record.groupName),
        derivationCode:
          record.derivationCode === null || record.derivationCode === undefined
            ? ""
            : String(record.derivationCode),
        quantityInvoiced: Number(record.quantityInvoiced),
        quantityReturned: Number(record.quantityReturned),
        unitPrice: Number(record.unitPrice),
        lineMarginPercent:
          record.lineMarginPercent === null ? null : Number(record.lineMarginPercent),
      }));
  }
}
