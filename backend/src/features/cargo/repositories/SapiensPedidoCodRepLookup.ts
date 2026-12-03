import { sqlPool, sqlPoolConnect } from "../../../database/sqlServer";
import type { PedidoCodRepLookup } from "./PedidoCodRepLookup";

const CHUNK_SIZE = 500;
type CodRepRow = { NUM_PED: number; CODREP: number | null };
// codven é o representante do pedido, inclusive quando sitped já não é 1.

export class SapiensPedidoCodRepLookup implements PedidoCodRepLookup {
  async findCodRepByNumPeds(numPeds: readonly number[]): Promise<ReadonlyMap<number, number>> {
    const unique = [...new Set(numPeds)];
    const found = new Map<number, number>();
    if (unique.length === 0) return found;
    await sqlPoolConnect;
    for (let offset = 0; offset < unique.length; offset += CHUNK_SIZE) {
      const chunk = unique.slice(offset, offset + CHUNK_SIZE);
      const request = sqlPool.request();
      const names = chunk.map((numPed, index) => {
        request.input(`n${index}`, numPed);
        return `@n${index}`;
      });
      const result = await request.query<CodRepRow>(
        `SELECT numped AS NUM_PED, codven AS CODREP FROM e120ped WHERE numped IN (${names.join(",")})`,
      );
      for (const row of result.recordset) {
        if (row.CODREP != null) found.set(Number(row.NUM_PED), Number(row.CODREP));
      }
    }
    return found;
  }
}
