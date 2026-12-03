import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/auth/AuthContext";
import { ibcExpedicaoService } from "../services/ibcExpedicaoService";
import { IBC_CARGAS_AGUARDANDO_ENTRADA_QUERY_KEY } from "../services/ibcRealtimeClient";
import { canAccessExpedicaoIbc } from "../utils/canAccessExpedicaoIbc";

export function useCargasAguardandoEntrada() {
  const { user } = useAuth();
  const allowed = canAccessExpedicaoIbc(user?.role);
  const query = useQuery({
    queryKey: IBC_CARGAS_AGUARDANDO_ENTRADA_QUERY_KEY,
    queryFn: ibcExpedicaoService.listCargasAguardandoEntrada,
    enabled: allowed,
  });
  return { allowed, ...query };
}
