import { Role } from "@prisma/client";
import { assertCanFecharViagemIbc } from "../permissions/assertCanFecharViagemIbc";

export type CandidatoAberturaEmpresa = {
  ibcId: string;
  identificador: string;
  custodia: "PATIO" | "EM_VIAGEM" | "ENTRADA" | "CLIENTE";
  motivoBaixa: "VENDA" | "TROCA" | null;
  alocacaoAbertaId: string | null;
  codCli: string | null;
  cliente: string | null;
  numPed: string | null;
};

export type AberturaChegaramAMaisListaItem = {
  ibcId: string;
  identificador: string;
  codCli: string | null;
  cliente: string | null;
  numPed: string | null;
};

export type ListarAberturasChegaramAMaisPort = {
  listar(): Promise<CandidatoAberturaEmpresa[]>;
};

function aberturaEmAberto(candidato: CandidatoAberturaEmpresa): boolean {
  return candidato.custodia === "CLIENTE"
    && candidato.motivoBaixa == null
    && candidato.alocacaoAbertaId != null;
}

function casaBusca(identificador: string, busca: string): boolean {
  const termo = busca.trim().toLowerCase();
  if (termo.length === 0) return true;
  return identificador.toLowerCase().includes(termo);
}

export class ListarAberturasChegaramAMaisUseCase {
  constructor(private readonly empresa: ListarAberturasChegaramAMaisPort) {}

  async execute(input: {
    actorRole: Role;
    busca?: string;
  }): Promise<{ aberturas: AberturaChegaramAMaisListaItem[] }> {
    assertCanFecharViagemIbc(input.actorRole);
    const candidatos = await this.empresa.listar();
    const aberturas = candidatos.flatMap((candidato) => {
      if (!aberturaEmAberto(candidato) || !casaBusca(candidato.identificador, input.busca ?? "")) return [];
      return [{
        ibcId: candidato.ibcId,
        identificador: candidato.identificador,
        codCli: candidato.codCli,
        cliente: candidato.cliente,
        numPed: candidato.numPed,
      }];
    });
    return { aberturas };
  }
}
