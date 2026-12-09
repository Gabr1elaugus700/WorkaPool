import {
  EntradaParaReabrir,
  FotoParaReabrirViagem,
} from "../repositories/IbcConciliacaoRepository";

export function entradasDesteFechamento(
  foto: FotoParaReabrirViagem,
  fechadaEm: Date,
): EntradaParaReabrir[] {
  const esperadas = entradasEsperadas(foto);
  const doCard = new Set(
    foto.entradasChegaramAMais.flatMap((card) => (card.entradaPatioIbcId ? [card.entradaPatioIbcId] : [])),
  );
  return foto.entradas.filter((entrada) => {
    if (entrada.origem === "CHEGARAM_A_MAIS") return doCard.has(entrada.id);
    return esperadas.some((esperada) => (
      esperada.ibcId === entrada.ibcId
      && esperada.origem === entrada.origem
      && entrada.abertoEm.getTime() >= fechadaEm.getTime()
    ));
  });
}

function entradasEsperadas(
  foto: FotoParaReabrirViagem,
): Array<{ ibcId: string; origem: "RETORNO" | "TROCA" }> {
  const esperadas: Array<{ ibcId: string; origem: "RETORNO" | "TROCA" }> = [];
  for (const marca of foto.marcas) {
    if (marca.destino === "RETORNOU") {
      const saiu = foto.containers.find((item) => item.alocacaoIbcId === marca.alocacaoIbcId);
      if (saiu) esperadas.push({ ibcId: saiu.ibcId, origem: "RETORNO" });
    }
    if (marca.destino === "TROCA" && marca.classificacaoTroca === "REALIZADA" && marca.ibcVoltouId) {
      esperadas.push({ ibcId: marca.ibcVoltouId, origem: "RETORNO" });
    }
    if (marca.destino === "TROCA" && !marca.classificacaoTroca && marca.ibcEntradaId) {
      esperadas.push({ ibcId: marca.ibcEntradaId, origem: "TROCA" });
    }
  }
  for (const linha of foto.linhasChegaramAMais) {
    if (linha.ibcId) esperadas.push({ ibcId: linha.ibcId, origem: "RETORNO" });
  }
  return esperadas;
}
