import type {
  AberturaPainel,
  AberturaPainelLinha,
  EscopoLeituraAberturas,
  FaixaPrazo,
  LinhaAbertura,
} from "../types/AberturaPainel.types";

const DIA_MS = 24 * 60 * 60 * 1000;

type AberturaVisivel = AberturaPainelLinha & {
  codCli: string | null;
  cliente: string | null;
};

type Grupo = {
  codCli: string | null;
  cliente: string | null;
  piorFaixa: FaixaPrazo;
  ficouMaisAntigo: string;
  ibcs: AberturaPainelLinha[];
};

/**
 * Monta o documento do painel: faixa, cards, blocos e ordem.
 * Não lê o banco e não grava saldo.
 */
export function montarPainelAberturas(
  linhas: readonly LinhaAbertura[],
  now: Date,
  escopo: EscopoLeituraAberturas,
): AberturaPainel {
  if (escopo.tipo === "nenhum") return painelVazio();

  const visiveis: AberturaVisivel[] = [];
  for (const linha of linhas) {
    const abertura = paraAbertura(linha, now);
    if (!abertura) continue;
    if (escopo.tipo === "codRep" && abertura.codRep !== escopo.codRep) continue;
    visiveis.push(abertura);
  }
  visiveis.sort(compararLinha);

  const grupos = new Map<string, Grupo>();
  for (const linha of visiveis) {
    const chave = linha.codCli ?? "\0";
    const grupo = grupos.get(chave);
    if (!grupo) {
      grupos.set(chave, {
        codCli: linha.codCli,
        cliente: linha.cliente,
        piorFaixa: linha.faixa,
        ficouMaisAntigo: linha.ficouEm,
        ibcs: [semCliente(linha)],
      });
      continue;
    }
    grupo.ibcs.push(semCliente(linha));
    if (rank(linha.faixa) > rank(grupo.piorFaixa)) grupo.piorFaixa = linha.faixa;
  }

  const clientes = [...grupos.values()].sort(compararGrupo).map((grupo) => ({
    codCli: grupo.codCli,
    cliente: grupo.cliente,
    quantidade: grupo.ibcs.length,
    piorFaixa: grupo.piorFaixa,
    ibcs: grupo.ibcs,
  }));

  return { cards: contar(visiveis), clientes };
}

function painelVazio(): AberturaPainel {
  return {
    cards: { total: 0, folga: 0, atencao: 0, prazoVencido: 0 },
    clientes: [],
  };
}

function paraAbertura(linha: LinhaAbertura, now: Date): AberturaVisivel | null {
  if (linha.custodia !== "CLIENTE") return null;
  if (linha.motivoBaixa === "VENDA") return null;
  if (linha.baixadoEm !== null) return null;
  if (linha.convertedToContainerId !== null) return null;
  if (linha.alocacaoEncerradaEm !== null) return null;
  if (linha.ficouEm == null) return null;

  const dias = diasNoCliente(linha.ficouEm, now);
  return {
    identificador: linha.identificador,
    ficouEm: linha.ficouEm.toISOString(),
    diasNoCliente: dias,
    faixa: faixaDoPrazo(dias),
    codRep: linha.codRep,
    codCli: linha.codCli,
    cliente: nomeCliente(linha.cliente),
  };
}

function semCliente(linha: AberturaVisivel): AberturaPainelLinha {
  return {
    identificador: linha.identificador,
    ficouEm: linha.ficouEm,
    diasNoCliente: linha.diasNoCliente,
    faixa: linha.faixa,
    codRep: linha.codRep,
  };
}

/** Dias UTC inteiros. Relógio adiantado conta como zero, folga. O dia 90 já é prazo vencido. */
function diasNoCliente(ficouEm: Date, now: Date): number {
  const dias = Math.floor((now.getTime() - ficouEm.getTime()) / DIA_MS);
  return dias < 0 ? 0 : dias;
}

function faixaDoPrazo(dias: number): FaixaPrazo {
  if (dias >= 90) return "PRAZO_VENCIDO";
  if (dias >= 30) return "ATENCAO";
  return "FOLGA";
}

function nomeCliente(cliente: string | null): string | null {
  if (cliente == null) return null;
  const nome = cliente.trim();
  return nome.length === 0 ? null : nome;
}

function rank(faixa: FaixaPrazo): number {
  if (faixa === "PRAZO_VENCIDO") return 3;
  if (faixa === "ATENCAO") return 2;
  return 1;
}

function compararLinha(a: AberturaVisivel, b: AberturaVisivel): number {
  if (a.ficouEm < b.ficouEm) return -1;
  if (a.ficouEm > b.ficouEm) return 1;
  if (a.identificador < b.identificador) return -1;
  if (a.identificador > b.identificador) return 1;
  return 0;
}

function compararGrupo(a: Grupo, b: Grupo): number {
  if (a.ficouMaisAntigo < b.ficouMaisAntigo) return -1;
  if (a.ficouMaisAntigo > b.ficouMaisAntigo) return 1;
  const porNome = (a.cliente ?? "").localeCompare(b.cliente ?? "", "pt-BR");
  if (porNome !== 0) return porNome;
  const idA = a.ibcs[0]?.identificador ?? "";
  const idB = b.ibcs[0]?.identificador ?? "";
  if (idA < idB) return -1;
  if (idA > idB) return 1;
  return 0;
}

function contar(linhas: readonly AberturaVisivel[]): AberturaPainel["cards"] {
  let folga = 0;
  let atencao = 0;
  let prazoVencido = 0;
  for (const linha of linhas) {
    if (linha.faixa === "FOLGA") folga += 1;
    else if (linha.faixa === "ATENCAO") atencao += 1;
    else prazoVencido += 1;
  }
  return { total: linhas.length, folga, atencao, prazoVencido };
}
