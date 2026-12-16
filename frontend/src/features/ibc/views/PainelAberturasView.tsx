import { useAuth } from "@/auth/AuthContext";
import PainelAberturasConteudo from "../components/PainelAberturasConteudo";
import ControleIbcShell from "../components/ControleIbcShell";
import { useAberturasPainel } from "../hooks/useAberturasPainel";
import type { AberturaPainel } from "../types/aberturaPainel.types";
import { controleIbcSections } from "../utils/controleIbcSections";
import { ibcSaldoPermissions } from "../utils/ibcSaldoPermissions";
import { resolveIbcTabStatus } from "../utils/resolveIbcTabStatus";

const VAZIO: AberturaPainel = {
  cards: { total: 0, folga: 0, atencao: 0, prazoVencido: 0 },
  clientes: [],
};

export default function PainelAberturasView() {
  const { user } = useAuth();
  const access = controleIbcSections.resolve(user?.role, "painel");
  const { isLoading, error, data } = useAberturasPainel(access.status === "ok");

  return (
    <ControleIbcShell
      acesso={access}
      description="Containers que ainda estão no cliente, da estadia mais antiga à mais recente."
      status={
        access.status === "ok"
          ? resolveIbcTabStatus({
              isLoading,
              error,
              isEmpty: false,
              loadingLabel: "Carregando aberturas…",
              empty: {
                title: "Nenhum container está com um cliente.",
                nextStep: "Quando um container ficar no cliente, a linha aparece aqui.",
              },
            })
          : null
      }
    >
      <PainelAberturasConteudo
        painel={data ?? VAZIO}
        podeVerSaldo={ibcSaldoPermissions.canRead(user?.role)}
        saldoTo={controleIbcSections.saldoTo}
      />
    </ControleIbcShell>
  );
}
