import { useQuery } from "@tanstack/react-query";
import { aberturaPainelService } from "../services/aberturaPainelService";

export function useAberturasPainel(enabled = true) {
  return useQuery({
    queryKey: ["ibc", "aberturas"],
    queryFn: aberturaPainelService.listar,
    enabled,
  });
}
