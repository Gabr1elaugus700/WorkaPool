import { useEffect } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "@/auth/AuthContext";
import { Package } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import DefaultLayout from "@/layout/DefaultLayout";
import CargaIbcCard from "../components/CargaIbcCard";
import ExpedicaoIbcAccessDeniedAlert from "../components/ExpedicaoIbcAccessDeniedAlert";
import ExpedicaoIbcEntradaDialog from "../components/ExpedicaoIbcEntradaDialog";
import ExpedicaoIbcFecharViagemDialog from "../components/ExpedicaoIbcFecharViagemDialog";
import ExpedicaoIbcKanbanColumn from "../components/ExpedicaoIbcKanbanColumn";
import ExpedicaoIbcPrepararDialog from "../components/ExpedicaoIbcPrepararDialog";
import IbcPageHeader from "../components/IbcPageHeader";
import { useCargasAguardandoEntrada } from "../hooks/useCargasAguardandoEntrada";
import { useCargasEmViagem } from "../hooks/useCargasEmViagem";
import { useCargasExpedicao } from "../hooks/useCargasExpedicao";
import { useIbcRealtime } from "../hooks/useIbcRealtime";
import {
  IBC_CARGAS_AGUARDANDO_ENTRADA_QUERY_KEY,
  IBC_CARGAS_EM_VIAGEM_QUERY_KEY,
  IBC_CARGAS_EXPEDICAO_QUERY_KEY,
} from "../services/ibcRealtimeClient";
import { compareCargasPorPrevisaoSaida } from "../utils/compareCargasPorPrevisaoSaida";
import { toError } from "../utils/toError";

function parseCodCar(raw: string | undefined): number | null {
  const n = Number(raw);
  return raw && Number.isFinite(n) && n > 0 ? n : null;
}

const PAINEIS = ["preparacao", "fechar-viagem", "entrada"] as const;
type Painel = (typeof PAINEIS)[number];

function painelDaRota(etapa: string | undefined): Painel | null {
  return PAINEIS.find((painel) => painel === etapa) ?? null;
}

export default function ExpedicaoIbcBoardView() {
  const { user } = useAuth();
  const { codCar: codCarParam, etapa } = useParams<{ codCar?: string; etapa?: string }>();
  const podeCancelarInspecaoEntrada = user?.role === "ADMIN" || user?.role === "GERENTE_DPTO";
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const codCar = parseCodCar(codCarParam);
  const painel = painelDaRota(etapa);
  const aguardando = useCargasExpedicao();
  const emViagem = useCargasEmViagem();
  const entrada = useCargasAguardandoEntrada();
  useIbcRealtime();

  const cargasEntrada = [...(entrada.data ?? [])].sort(compareCargasPorPrevisaoSaida);
  const cargaEntrada = codCar == null ? null : cargasEntrada.find((item) => item.codCar === codCar) ?? null;
  const cargaEmViagem = codCar == null ? null : (emViagem.data ?? []).find((item) => item.codCar === codCar) ?? null;

  useEffect(() => {
    if (painel !== "entrada" || codCar == null || !entrada.isSuccess) return;
    if (cargaEntrada != null) return;
    navigate("/expedicao-ibc", { replace: true });
  }, [cargaEntrada, codCar, entrada.isSuccess, navigate, painel]);

  if (!aguardando.allowed) return <ExpedicaoIbcAccessDeniedAlert />;

  if (codCar != null && etapa == null) {
    return <Navigate to={`/expedicao-ibc/${codCar}/preparacao`} replace />;
  }
  if (etapa != null && painel == null) {
    return <Navigate to="/expedicao-ibc" replace />;
  }

  const fecharPainel = () => {
    void queryClient.invalidateQueries({ queryKey: IBC_CARGAS_EXPEDICAO_QUERY_KEY });
    void queryClient.invalidateQueries({ queryKey: IBC_CARGAS_EM_VIAGEM_QUERY_KEY });
    void queryClient.invalidateQueries({ queryKey: IBC_CARGAS_AGUARDANDO_ENTRADA_QUERY_KEY });
    navigate("/expedicao-ibc");
  };

  const cargasAguardando = [...(aguardando.data ?? [])].sort(compareCargasPorPrevisaoSaida);
  const cargasEmViagem = [...(emViagem.data ?? [])].sort(compareCargasPorPrevisaoSaida);

  return (
    <DefaultLayout>
      <IbcPageHeader
        title="Expedição IBC"
        icon={<Package className="h-7 w-7 text-primary" aria-hidden />}
      />
      <div className="grid grid-cols-3 items-start gap-4">
        <ExpedicaoIbcKanbanColumn
          section="aguardando"
          title="Aguardando expedição"
          count={cargasAguardando.length}
          loading={aguardando.isLoading}
          errorMessage={aguardando.error ? toError(aguardando.error).message : null}
          emptyTitle="Nenhuma carga aguardando expedição."
          emptyNext="Quando uma carga com pedidos IBC for fechada no Sapiens, ela aparece aqui."
        >
          {cargasAguardando.map((item) => (
            <CargaIbcCard key={item.codCar} variant="aguardando" item={item} />
          ))}
        </ExpedicaoIbcKanbanColumn>
        <ExpedicaoIbcKanbanColumn
          section="em-viagem"
          title="Em viagem"
          count={cargasEmViagem.length}
          loading={emViagem.isLoading}
          errorMessage={emViagem.error ? toError(emViagem.error).message : null}
          emptyTitle="Nenhuma carga em viagem."
          emptyNext="Ao fechar a expedição, a carga passa para esta coluna."
        >
          {cargasEmViagem.map((item) => (
            <CargaIbcCard key={item.codCar} variant="em-viagem" item={item} />
          ))}
        </ExpedicaoIbcKanbanColumn>
        <ExpedicaoIbcKanbanColumn
          section="entrada"
          title="Entrada no pátio"
          count={cargasEntrada.length}
          loading={entrada.isLoading}
          errorMessage={entrada.error ? toError(entrada.error).message : null}
          emptyTitle="Nenhuma carga aguardando entrada."
          emptyNext="Ao fechar uma viagem, a carga fica aqui até a entrada no pátio terminar."
        >
          {cargasEntrada.map((item) => (
            <CargaIbcCard
              key={item.codCar}
              variant="entrada"
              item={item}
              podeCancelarInspecaoEntrada={podeCancelarInspecaoEntrada}
            />
          ))}
        </ExpedicaoIbcKanbanColumn>
      </div>
      {painel === "preparacao" && codCar != null ? (
        <ExpedicaoIbcPrepararDialog codCar={codCar} onClose={fecharPainel} />
      ) : null}
      {painel === "fechar-viagem" && codCar != null ? (
        <ExpedicaoIbcFecharViagemDialog
          codCar={codCar}
          destino={cargaEmViagem?.destino ?? ""}
          onClose={fecharPainel}
        />
      ) : null}
      {painel === "entrada" && cargaEntrada != null ? (
        <ExpedicaoIbcEntradaDialog carga={cargaEntrada} onClose={fecharPainel} />
      ) : null}
    </DefaultLayout>
  );
}
