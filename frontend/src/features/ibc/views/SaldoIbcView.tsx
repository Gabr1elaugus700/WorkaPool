import { useAuth } from "@/auth/AuthContext";
import ControleIbcShell from "../components/ControleIbcShell";
import SaldoIbcPainel from "../components/SaldoIbcPainel";
import { useSaldoIbc } from "../hooks/useSaldoIbc";
import { ibcSaldoPermissions } from "../utils/ibcSaldoPermissions";
import { resolveIbcTabStatus } from "../utils/resolveIbcTabStatus";

export default function SaldoIbcView() {
  const { user } = useAuth();
  const access = ibcSaldoPermissions.canRead(user?.role)
    ? { status: "ok" as const }
    : { status: "denied" as const };
  const { isLoading, error, data, registro } = useSaldoIbc(access.status === "ok");
  const vendedores = data?.vendedores ?? [];

  return (
    <ControleIbcShell
      acesso={access}
      requiredRoles={ibcSaldoPermissions.readRoles}
      description="Dívida de IBC por vendedor, nascida no fechamento da viagem. Crédito de retorno, abatimento e ajuste são manuais."
      status={
        access.status === "ok"
          ? resolveIbcTabStatus({
              isLoading,
              error,
              isEmpty: vendedores.length === 0,
              loadingLabel: "Carregando saldo…",
              empty: {
                title: "Nenhum saldo de IBC.",
                nextStep: "A dívida aparece quando uma viagem for fechada com empréstimo no cliente.",
              },
            })
          : null
      }
    >
      <SaldoIbcPainel
        vendedores={vendedores}
        podeAjustar={ibcSaldoPermissions.canWrite(user?.role)}
        enviando={registro.isPending}
        erro={registro.error instanceof Error ? registro.error.message : null}
        onRegistrar={(pedido) => registro.mutate(pedido)}
      />
    </ControleIbcShell>
  );
}
