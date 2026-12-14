import { Role } from "@prisma/client";
import { AppError } from "../../../utils/AppError";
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

    const mixGruposSnapshot = extractOverviewCustomerMixGruposSnapshot(snapshot.payload);
    if (!mixGruposSnapshot) {
      throw this.notFound(input.customerCode);
    }

    const groups = mixGruposSnapshot.customers[String(input.customerCode)];
    if (!groups) {
      throw this.notFound(input.customerCode);
    }

    return {
      customerCode: input.customerCode,
      groups: groups.map(mapOverviewCustomerMixGrupoRow),
    };
  }

  private notFound(customerCode: number): AppError {
    return new AppError({
      message: `Overview customer ${customerCode} not found`,
      statusCode: 404,
      code: "OVERVIEW_CUSTOMER_NOT_FOUND",
    });
  }
}
