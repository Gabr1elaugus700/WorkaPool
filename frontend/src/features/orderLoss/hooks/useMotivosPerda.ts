import { useQuery } from "@tanstack/react-query";
import { motivosPerdaService } from "../services/motivosPerdaService";

export const useMotivosPerdaAtivos = () => {
  return useQuery({
    queryKey: ["motivos-perda", "ativos"],
    queryFn: () => motivosPerdaService.list(true),
    staleTime: 1000 * 60,
  });
};
