import { aberturaPainelContracts } from "../../features/ibc/contracts/aberturaPainel.contracts";
import { alertaPedidoAberturaContracts } from "../../features/ibc/contracts/alertaPedidoAbertura.contracts";
import { avisoRepresentanteContracts } from "../../features/ibc/contracts/avisoRepresentante.contracts";
import { chegaramAMaisContracts } from "../../features/ibc/contracts/chegaramAMais.contracts";
import { conciliacaoViagemContracts } from "../../features/ibc/contracts/conciliacaoViagem.contracts";
import { emprestimoAtrasadoContracts } from "../../features/ibc/contracts/emprestimoAtrasado.contracts";
import { entradaPatioChecklistContracts } from "../../features/ibc/contracts/entradaPatioChecklist.contracts";
import { ibcCadastroContracts } from "../../features/ibc/contracts/ibcCadastro.contracts";
import { ibcProdutoConfigContracts } from "../../features/ibc/contracts/ibcProdutoConfig.contracts";

export const ibcPaths = [
  ...avisoRepresentanteContracts,
  ...chegaramAMaisContracts,
  ...conciliacaoViagemContracts,
  ...emprestimoAtrasadoContracts,
  ...aberturaPainelContracts,
  ...alertaPedidoAberturaContracts,
  ...ibcProdutoConfigContracts,
  ...entradaPatioChecklistContracts,
  ...ibcCadastroContracts,
];
