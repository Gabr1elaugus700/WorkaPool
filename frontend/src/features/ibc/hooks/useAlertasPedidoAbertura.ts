import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { alertaPedidoAberturaService } from "../services/alertaPedidoAberturaService";
import { toError } from "../utils/toError";

const ALERTAS_PEDIDO_ABERTURA_QUERY_KEY = ["ibc", "alertas-pedido-abertura"] as const;

export function useAlertasPedidoAbertura() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ALERTAS_PEDIDO_ABERTURA_QUERY_KEY,
    queryFn: alertaPedidoAberturaService.listar,
  });
  const dispensar = useMutation({
    mutationFn: alertaPedidoAberturaService.dispensar,
    onSuccess: async () => {
      toast.success("Alerta dispensado");
      await queryClient.invalidateQueries({ queryKey: ALERTAS_PEDIDO_ABERTURA_QUERY_KEY });
    },
    onError: (err: unknown) => {
      toast.error(toError(err).message || "Falha ao dispensar o alerta");
    },
  });

  return { dispensar, ...query };
}
