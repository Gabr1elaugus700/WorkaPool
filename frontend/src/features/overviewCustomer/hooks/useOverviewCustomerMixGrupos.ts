import { useQuery } from "@tanstack/react-query";
import { OverviewCustomerService } from "../services/overviewCustomerService";

export function useOverviewCustomerMixGrupos(
  customerCode: number | null,
  enabled = true,
) {
  return useQuery({
    queryKey: ["overview-customer-mix-grupos", customerCode],
    queryFn: async () => {
      if (customerCode == null) {
        throw new Error("clienteId inválido");
      }
      return OverviewCustomerService.getMixGrupos(customerCode);
    },
    enabled: customerCode != null && enabled,
    staleTime: 1000 * 30,
  });
}
