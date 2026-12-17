import { Router } from "express";
import { Role } from "@prisma/client";
import {
  authMiddleware,
  requireRoles,
} from "../../../../middlewares/authMiddleware";
import { validate } from "../../../../middlewares/validate";
import { IbcCadastroHttpSchemas } from "../schemas/IbcCadastroSchema";
import { ibcProdutoConfigSchemas } from "../schemas/IbcProdutoSchema";
import { IbcController } from "../controllers/IbcController";
import { IbcChecklistController } from "../controllers/IbcChecklistController";
import { IbcInspecaoController } from "../controllers/IbcInspecaoController";
import { IbcEntradaPatioController } from "../controllers/IbcEntradaPatioController";
import { IbcChegaramAMaisController } from "../controllers/IbcChegaramAMaisController";
import { IbcConciliacaoController } from "../controllers/IbcConciliacaoController";
import { createIbcAvisoRoutes } from "./IbcAvisoRoute";
import { createIbcAlertaPedidoAberturaRoutes } from "./IbcAlertaPedidoAberturaRoute";
import { createIbcConciliacaoErpRoutes } from "./IbcConciliacaoErpRoute";
import { createIbcAberturaRoutes } from "./IbcAberturaRoute";
import { createIbcEmprestimoAtrasadoRoutes } from "./IbcEmprestimoAtrasadoRoute";
import { createIbcSaldoRoutes } from "./IbcSaldoRoute";

const router = Router();

/** Leitura: ALMOX e ADMIN (e leitura ampla para alinhamento operacional). */
const ibcReadRoles: Role[] = [
  Role.ADMIN,
  Role.ALMOX,
  Role.LOGISTICA,
  Role.GERENTE_DPTO,
];

/** Mutações de preparação/expedição: somente ADMIN + ALMOX (LOGISTICA → 403). */
const ibcWriteRoles: Role[] = [Role.ADMIN, Role.ALMOX];

/** Colunas Em viagem e Entrada no pátio. A lista solta de entradas continua em writeAuth. */
const ibcQuadroRoles: Role[] = [Role.ADMIN, Role.ALMOX, Role.GERENTE_DPTO];

const readAuth = [authMiddleware, requireRoles(ibcReadRoles)];
const writeAuth = [authMiddleware, requireRoles(ibcWriteRoles)];

router.get("/checklist-itens", readAuth, IbcChecklistController.listItens);
router.post("/checklist-itens", writeAuth, IbcChecklistController.createItem);
router.patch("/checklist-itens/:itemId", writeAuth, IbcChecklistController.updateItem);

router.get("/checklists", readAuth, IbcChecklistController.listChecklists);
router.post("/checklists", writeAuth, IbcChecklistController.createChecklist);
router.get("/checklists/:checklistId", readAuth, IbcChecklistController.getChecklist);
router.patch("/checklists/:checklistId", writeAuth, IbcChecklistController.updateChecklist);

router.post(
  "/",
  authMiddleware,
  requireRoles(ibcWriteRoles),
  validate(IbcCadastroHttpSchemas.createNovo),
  IbcController.createNovoIbc,
);

router.get("/produtos", readAuth, IbcController.listProdutoConfig);
router.put(
  "/produtos/universal",
  writeAuth,
  validate(ibcProdutoConfigSchemas.salvarUniversal),
  IbcController.saveProdutoUniversal,
);
router.put(
  "/produtos/grupos/:grupoCodigo",
  writeAuth,
  validate(ibcProdutoConfigSchemas.salvarGrupo),
  IbcController.saveProdutoGrupo,
);
router.get("/produtos/:produtoId/checklists", readAuth, IbcChecklistController.listPadroes);
router.post("/produtos/:produtoId/checklists", writeAuth, IbcChecklistController.vincularPadrao);
router.delete(
  "/produtos/:produtoId/checklists/:checklistModeloId",
  writeAuth,
  IbcChecklistController.desvincularPadrao,
);

router.post(
  "/lote",
  authMiddleware,
  requireRoles(ibcWriteRoles),
  validate(IbcCadastroHttpSchemas.createLote),
  IbcController.createLoteIbc,
);

router.get(
  "/",
  authMiddleware,
  requireRoles(ibcReadRoles),
  IbcController.listPool,
);

router.get(
  "/alerts",
  authMiddleware,
  requireRoles(ibcReadRoles),
  IbcController.listAlerts,
);

router.use("/avisos", createIbcAvisoRoutes());
router.use("/alertas-pedido-abertura", createIbcAlertaPedidoAberturaRoutes());

router.get("/entradas-patio", writeAuth, IbcEntradaPatioController.listar);

// WOR-86
router.get("/chegaram-a-mais/aberturas", writeAuth, IbcChegaramAMaisController.listarAberturas);
router.post(
  "/entrar-chegaram-a-mais/:cardId/abertura",
  writeAuth,
  IbcChegaramAMaisController.apontarAbertura,
);

router.use("/conciliacao-erp", createIbcConciliacaoErpRoutes());

router.use("/aberturas", createIbcAberturaRoutes());

router.use("/emprestimos-atrasados", createIbcEmprestimoAtrasadoRoutes());

router.use("/saldo", createIbcSaldoRoutes());

router.patch(
  "/:id",
  authMiddleware,
  requireRoles(ibcWriteRoles),
  IbcController.patchDataLimite,
);

router.get(
  "/:id/historico",
  authMiddleware,
  requireRoles(ibcReadRoles),
  IbcController.listHistorico,
);

router.get("/:id/checklists", readAuth, IbcChecklistController.listVinculos);
router.post("/:id/checklists", writeAuth, IbcChecklistController.vincular);
router.delete("/:id/checklists/:checklistModeloId", writeAuth, IbcChecklistController.desvincular);

router.get("/:id/inspecoes", readAuth, IbcInspecaoController.listar);
router.post("/:id/inspecoes", writeAuth, IbcInspecaoController.registrar);

// WOR-88
router.post(
  "/entrar-chegaram-a-mais/:cardId/cadastro",
  writeAuth,
  IbcEntradaPatioController.cadastrarChegaramAMais,
);

router.post("/:id/entrada-patio", writeAuth, IbcEntradaPatioController.abrir);
router.post("/:id/entrada-patio/checklist", writeAuth, IbcEntradaPatioController.vincularChecklist);
router.post("/:id/entrada-patio/concluir", writeAuth, IbcEntradaPatioController.concluir);

router.patch(
  "/:id/converter-nao-homologado",
  authMiddleware,
  requireRoles(ibcWriteRoles),
  IbcController.convertToNaoHomologado,
);

router.patch(
  "/:id/produto",
  authMiddleware,
  requireRoles(ibcWriteRoles),
  IbcController.changeProduto,
);

router.delete(
  "/:id",
  authMiddleware,
  requireRoles(ibcWriteRoles),
  IbcController.softDelete,
);

router.get(
  "/cargas-expedicao",
  authMiddleware,
  requireRoles(ibcReadRoles),
  IbcController.listCargasExpedicao,
);

router.get(
  "/events",
  authMiddleware,
  requireRoles(ibcReadRoles),
  IbcController.streamEvents,
);

router.get(
  "/cargas-expedicao/:codCar",
  authMiddleware,
  requireRoles(ibcReadRoles),
  IbcController.getCargaExpedicaoDetail,
);

router.get(
  "/cargas-expedicao/:codCar/containers",
  authMiddleware,
  requireRoles(ibcReadRoles),
  IbcController.listContainersCarga,
);

router.post(
  "/alocacoes",
  authMiddleware,
  requireRoles(ibcWriteRoles),
  IbcController.createAlocacao,
);

/** DELETE by alocacao id (UUID). Documented alternative to identificador+codCar. */
router.delete(
  "/alocacoes/:id",
  authMiddleware,
  requireRoles(ibcWriteRoles),
  IbcController.removeAlocacao,
);

router.get(
  "/expedicoes/em-viagem",
  authMiddleware,
  requireRoles(ibcQuadroRoles),
  IbcController.listCargasEmViagem,
);

router.get(
  "/expedicoes/aguardando-entrada",
  authMiddleware,
  requireRoles(ibcQuadroRoles),
  IbcController.listCargasAguardandoEntrada,
);

router.get(
  "/expedicoes/:codCar/relatorio-viagem",
  authMiddleware,
  requireRoles(ibcWriteRoles),
  IbcController.getRelatorioViagem,
);

router.get(
  "/expedicoes/:codCar/conciliacao",
  authMiddleware,
  requireRoles(ibcWriteRoles),
  IbcConciliacaoController.consultar,
);

router.put(
  "/expedicoes/:codCar/conciliacao",
  authMiddleware,
  requireRoles(ibcWriteRoles),
  IbcConciliacaoController.salvar,
);

router.post(
  "/expedicoes/:codCar/conciliacao/trocas",
  authMiddleware,
  requireRoles(ibcWriteRoles),
  IbcConciliacaoController.registrarTroca,
);

router.post(
  "/stages-troca/:stageId/cadastro",
  writeAuth,
  IbcConciliacaoController.cadastrarStage,
);

// WOR-87
router.get(
  "/chegaram-a-mais/vendas",
  writeAuth,
  IbcChegaramAMaisController.buscarVendas,
);
router.post(
  "/entrar-chegaram-a-mais/:cardId/venda",
  writeAuth,
  IbcChegaramAMaisController.apontarVenda,
);

router.post(
  "/expedicoes/:codCar/fechar-viagem",
  authMiddleware,
  requireRoles(ibcWriteRoles),
  IbcConciliacaoController.fecharViagem,
);

router.post(
  "/expedicoes/:codCar/reabrir-viagem",
  authMiddleware,
  IbcConciliacaoController.reabrirViagem,
);

// WOR-89
router.post(
  "/expedicoes/:codCar/cancelar-inspecao-entrada",
  authMiddleware,
  IbcConciliacaoController.cancelarInspecaoEntrada,
);

router.post(
  "/expedicoes",
  authMiddleware,
  requireRoles(ibcWriteRoles),
  IbcController.fecharExpedicao,
);

export default router;
