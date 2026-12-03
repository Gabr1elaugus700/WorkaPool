import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/auth/AuthContext";
import { ibcExpedicaoService } from "../services/ibcExpedicaoService";
import { IBC_CARGAS_EXPEDICAO_QUERY_KEY } from "../services/ibcRealtimeClient";
import { canAccessExpedicaoIbc } from "../utils/canAccessExpedicaoIbc";

export function useCargasExpedicao() {
  const { user } = useAuth();
  const allowed = canAccessExpedicaoIbc(user?.role);
  const query = useQuery({
    queryKey: IBC_CARGAS_EXPEDICAO_QUERY_KEY,
    queryFn: ibcExpedicaoService.listCargasExpedicao,
    enabled: allowed,
  });
  return { allowed, ...query };
}
