import { Role } from "@prisma/client";
import { AppError } from "../../../utils/AppError";
import { extractOverviewCustomerIdentitySnapshot } from "../sync/extractOverviewCustomerIdentitySnapshot";
import { extractOverviewCustomerMixGruposSnapshot } from "../sync/extractOverviewCustomerMixGruposSnapshot";
import type { OverviewCustomerSyncStore } from "../sync/ports";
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

const OVERVIEW_ALLOWED_ROLES: Role[] = [Role.ADMIN, Role.GERENTE_DPTO, Role.VENDAS];

export class GetOverviewCustomerMixGruposUseCase {
  constructor(private readonly store: OverviewCustomerSyncStore) {}

  async execute(
    input: GetOverviewCustomerMixGruposInput,
  ): Promise<GetOverviewCustomerMixGruposResult> {
    if (!OVERVIEW_ALLOWED_ROLES.includes(input.role)) {
      throw this.forbidden();
    }

    const snapshot = await this.store.getServedSnapshot();
    if (!snapshot) {
      throw this.notFound(input.customerCode);
    }

    const identitySnapshot = extractOverviewCustomerIdentitySnapshot(snapshot.payload);
    const customer = identitySnapshot?.customers[String(input.customerCode)] ?? null;
    if (!customer) {
      throw this.notFound(input.customerCode);
    }

    if (input.role === Role.VENDAS && customer.primaryCodRep !== input.codRep) {
      throw this.forbidden();
    }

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

  private forbidden(): AppError {
    return new AppError({
      message: "Acesso negado",
      statusCode: 403,
      code: "OVERVIEW_CUSTOMER_FORBIDDEN",
    });
  }

  private notFound(customerCode: number): AppError {
    return new AppError({
      message: `Overview customer ${customerCode} not found`,
      statusCode: 404,
      code: "OVERVIEW_CUSTOMER_NOT_FOUND",
    });
  }
}
