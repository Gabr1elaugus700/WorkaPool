import { Role } from "@prisma/client";
import { extractOverviewCustomerMixGruposSnapshot } from "../sync/extractOverviewCustomerMixGruposSnapshot";
import type { OverviewCustomerSyncStore } from "../sync/ports";
import { assertOverviewCustomerAccess } from "../utils/assertOverviewCustomerAccess";
import {
  mapOverviewCustomerMixGrupoRow,
  type OverviewCustomerMixGrupoDTO,
} from "../utils/mapOverviewCustomerMixGrupoRow";

export type GetOverviewCustomerMixGruposInput = {
  customerCode: number;
  role: Role;
  codRep?: number;
};

export type GetOverviewCustomerMixGruposResult = {
  customerCode: number;
  groups: OverviewCustomerMixGrupoDTO[];
};

export class GetOverviewCustomerMixGruposUseCase {
  constructor(private readonly store: OverviewCustomerSyncStore) {}

  async execute(
    input: GetOverviewCustomerMixGruposInput,
  ): Promise<GetOverviewCustomerMixGruposResult> {
    const { snapshot } = await assertOverviewCustomerAccess(this.store, input);

    // The customer exists in the Overview (assertOverviewCustomerAccess already
    // 404s otherwise). A missing mix-grupos slice — or a customer absent from
    // it — just means no mix revenue in the cut, so the tree is empty, not an
    // error. Mirrors the ganhos-por-grupo endpoint; 404 stays for unknown
    // customers only. (WOR-103)
    const mixGruposSnapshot = extractOverviewCustomerMixGruposSnapshot(snapshot.payload);
    const groups = mixGruposSnapshot?.customers[String(input.customerCode)] ?? [];

    return {
      customerCode: input.customerCode,
      groups: groups.map(mapOverviewCustomerMixGrupoRow),
    };
  }
}
