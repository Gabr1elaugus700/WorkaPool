import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { conciliacaoViagemService } from "../services/conciliacaoViagemService";
import type {
  ChegaramAMaisLinhaDTO,
  ClassificacaoTroca,
  ConciliacaoViagemDTO,
  DestinoConciliacao,
} from "../types/conciliacaoViagem.types";
import { conciliacaoVolta } from "../utils/conciliacaoVolta.utils";
import { toError } from "../utils/toError";

export function useConciliacaoViagem(codCar: number | null, enabled: boolean, onFechada: () => void) {
  const [viagem, setViagem] = useState<ConciliacaoViagemDTO | null>(null);
  const [chegaramAMaisLinhas, setChegaramAMaisLinhas] = useState<ChegaramAMaisLinhaDTO[]>([]);
  const [trocaAberta, setTrocaAberta] = useState<{ alocacaoIbcId: string; numPed: string; identificador: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [pedindoConfirmacao, setPedindoConfirmacao] = useState(false);

  const carregar = useCallback(async () => {
    if (codCar == null) return;
    setLoading(true);
    setError(null);
    try {
      const carregada = await conciliacaoViagemService.consultar(codCar);
      setViagem(carregada);
      setChegaramAMaisLinhas(carregada.chegaramAMaisLinhas ?? []);
    } catch (err) {
      setError(toError(err));
    } finally {
      setLoading(false);
    }
  }, [codCar]);

  useEffect(() => {
    if (enabled) void carregar();
  }, [enabled, carregar]);

  const alternarDestino = (alocacaoIbcId: string, destino: DestinoConciliacao, numPed: string | null) => {
    setPedindoConfirmacao(false);
    setViagem((atual) => (
      atual
        ? { ...atual, itens: conciliacaoVolta.alternarDestino(atual.itens, atual.pedidos, alocacaoIbcId, destino, numPed) }
        : atual
    ));
  };

  const pedirTroca = (alocacaoIbcId: string, numPed: string, identificador: string) => {
    setPedindoConfirmacao(false);
    const atual = viagem?.itens.find((item) => item.alocacaoIbcId === alocacaoIbcId);
    if (atual?.destino === "TROCA" && atual.numPed === numPed) {
      alternarDestino(alocacaoIbcId, "TROCA", numPed);
      return;
    }
    setTrocaAberta({ alocacaoIbcId, numPed, identificador });
  };

  const marcarContainerNovo = (alocacaoIbcId: string, numPed: string) => {
    setPedindoConfirmacao(false);
    setViagem((atual) => {
      if (!atual) return atual;
      const linha = atual.itens.find((item) => item.alocacaoIbcId === alocacaoIbcId);
      if (linha?.destino === "TROCA" && linha.classificacaoTroca === "SEM_IDENTIFICADOR" && linha.numPed === numPed) {
        return {
          ...atual,
          itens: conciliacaoVolta.alternarDestino(atual.itens, atual.pedidos, alocacaoIbcId, "TROCA", numPed),
        };
      }
      return {
        ...atual,
        itens: conciliacaoVolta.classificarTroca(
          atual.itens,
          atual.pedidos,
          alocacaoIbcId,
          numPed,
          "SEM_IDENTIFICADOR",
          "",
        ),
      };
    });
  };

  const confirmarTroca = (classificacao: ClassificacaoTroca, identificadorVoltou: string) => {
    if (!trocaAberta) return;
    setViagem((atual) => (
      atual
        ? {
          ...atual,
          itens: conciliacaoVolta.classificarTroca(
            atual.itens,
            atual.pedidos,
            trocaAberta.alocacaoIbcId,
            trocaAberta.numPed,
            classificacao,
            identificadorVoltou,
          ),
        }
        : atual
    ));
    setTrocaAberta(null);
  };

  const adicionarExcedente = (identificador: string | null) => {
    setPedindoConfirmacao(false);
    setChegaramAMaisLinhas((atual) => [
      ...atual,
      identificador
        ? { identificador, semIdentificador: false }
        : { identificador: null, semIdentificador: true },
    ]);
  };

  const removerExcedente = (indice: number) => {
    setPedindoConfirmacao(false);
    setChegaramAMaisLinhas((atual) => atual.filter((_, posicao) => posicao !== indice));
  };

  const persistir = async (): Promise<ConciliacaoViagemDTO | null> => {
    if (!viagem || codCar == null) return null;
    const salva = await conciliacaoViagemService.salvar(codCar, {
      itens: viagem.itens.flatMap((item) => !conciliacaoVolta.temDestino(item) || item.destino == null ? [] : [{
        alocacaoIbcId: item.alocacaoIbcId,
        destino: item.destino,
        ...(item.destino === "RETORNOU" || !item.numPed ? {} : { numPed: item.numPed }),
        ...(item.destino === "TROCA" && item.classificacaoTroca ? { classificacaoTroca: item.classificacaoTroca } : {}),
        ...(item.destino === "TROCA" && item.identificadorVoltou ? { identificadorVoltou: item.identificadorVoltou } : {}),
      }]),
      chegaramAMaisLinhas: chegaramAMaisLinhas.map((linha) => (
        linha.semIdentificador
          ? { semIdentificador: true }
          : { identificador: linha.identificador ?? "" }
      )),
    });
    setViagem(salva);
    setChegaramAMaisLinhas(salva.chegaramAMaisLinhas ?? []);
    return salva;
  };

  const fecharNoServidor = async (salva: ConciliacaoViagemDTO) => {
    if (codCar == null) return;
    const confirmacoes = conciliacaoVolta.confirmacoes(conciliacaoVolta.barras(salva.pedidos, salva.itens));
    await conciliacaoViagemService.fechar(codCar, confirmacoes.length > 0 ? { confirmacoes } : {});
    setPedindoConfirmacao(false);
    toast.success("Viagem fechada.");
    onFechada();
  };

  const executar = async (fechar: boolean) => {
    setSalvando(true);
    setAviso(null);
    try {
      const salva = await persistir();
      if (!salva) return;
      if (!fechar) {
        toast.success("Conciliação salva.");
        return;
      }
      const pendentes = conciliacaoVolta.confirmacoes(conciliacaoVolta.barras(salva.pedidos, salva.itens));
      if (pendentes.length > 0) {
        setPedindoConfirmacao(true);
        return;
      }
      await fecharNoServidor(salva);
    } catch (err) {
      setAviso(toError(err).message);
    } finally {
      setSalvando(false);
    }
  };

  const confirmarFechamento = async () => {
    setSalvando(true);
    setAviso(null);
    try {
      const salva = await persistir();
      if (!salva) return;
      await fecharNoServidor(salva);
    } catch (err) {
      setAviso(toError(err).message);
    } finally {
      setSalvando(false);
    }
  };

  const fechada = viagem?.viagemFechadaEm != null;
  const marcados = viagem?.itens.filter(conciliacaoVolta.temDestino).length ?? 0;
  const total = viagem?.itens.length ?? 0;
  const barras = viagem ? conciliacaoVolta.barras(viagem.pedidos, viagem.itens) : [];

  return {
    viagem,
    chegaramAMaisLinhas,
    trocaAberta,
    loading,
    error,
    aviso,
    salvando,
    fechada,
    marcados,
    total,
    divergencias: conciliacaoVolta.divergentes(barras),
    pedindoConfirmacao,
    podeFechar: !fechada && !salvando && marcados === total && total > 0,
    alternarDestino,
    pedirTroca,
    marcarContainerNovo,
    confirmarTroca,
    cancelarTroca: () => setTrocaAberta(null),
    adicionarExcedente,
    removerExcedente,
    salvarAndamento: () => executar(false),
    fecharViagem: () => executar(true),
    confirmarFechamento,
    cancelarConfirmacao: () => setPedindoConfirmacao(false),
  };
}
