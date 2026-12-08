/** Placa sugerida a partir de um IBC que ainda está no cliente do stage. */
export type SugestaoIbcCliente = {
  identificador: string;
  grupoCodigo: string | null;
  homologado: boolean;
  corHex: string | null;
  universal: boolean;
};

export type IbcNoClienteParaSugestao = SugestaoIbcCliente & {
  codCli: string;
};

type StageComCodCli = { codCli: string | null };

/**
 * Anexa a cada stage os IBCs lidos daquele `codCli`.
 * Stage sem cliente (Chegaram a mais) fica com lista vazia.
 * A lista sai em ordem crescente de `identificador` (pt-BR) e sem identificador repetido.
 */
export function anexarSugestoesStageEntrada<T extends StageComCodCli>(
  stages: readonly T[],
  ibcs: readonly IbcNoClienteParaSugestao[],
): Array<T & { sugestoes: SugestaoIbcCliente[] }> {
  const porCodCli = new Map<string, SugestaoIbcCliente[]>();
  for (const ibc of ibcs) {
    const codCli = textoOuNull(ibc.codCli);
    if (!codCli) continue;
    const lista = porCodCli.get(codCli) ?? [];
    if (lista.some((item) => item.identificador === ibc.identificador)) continue;
    lista.push({
      identificador: ibc.identificador,
      grupoCodigo: ibc.grupoCodigo,
      homologado: ibc.homologado,
      corHex: ibc.corHex,
      universal: ibc.universal,
    });
    porCodCli.set(codCli, lista);
  }
  for (const lista of porCodCli.values()) {
    lista.sort((a, b) => a.identificador.localeCompare(b.identificador, "pt-BR"));
  }

  return stages.map((stage) => {
    const codCli = textoOuNull(stage.codCli);
    const sugestoes = codCli ? porCodCli.get(codCli) : undefined;
    return { ...stage, sugestoes: sugestoes ? [...sugestoes] : [] };
  });
}

function textoOuNull(value: string | null | undefined): string | null {
  const texto = value?.trim() ?? "";
  return texto.length > 0 ? texto : null;
}
