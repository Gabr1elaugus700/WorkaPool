import {
  AlocacaoIbcRecord,
  CargaAguardandoEntrada,
  CargaEmViagem,
  CargaExpedicaoPendente,
  CargaExpedicaoRef,
  CargaPedidoIbcSnapshot,
  CreateAlocacaoIbcData,
  ExpedicaoIbcRecord,
  FecharExpedicaoIbcData,
  IbcCandidatoPaleta,
  IbcParaCompatibilidade,
  IbcPlacaPaleta,
  IbcRecord,
  IbcVinculadoPaleta,
} from "../types/IbcExpedicao.types";

export interface IIbcExpedicaoRepository {
  getCargaByCodCar(codCar: number): Promise<CargaExpedicaoRef | null>;
  listCargasPendentesExpedicao(): Promise<CargaExpedicaoPendente[]>;
  listCargasEmViagem(): Promise<CargaEmViagem[]>;
  listCargasAguardandoEntrada(): Promise<CargaAguardandoEntrada[]>;
  listPedidosIbcByCargaId(cargaId: string): Promise<CargaPedidoIbcSnapshot[]>;
  findIbcByIdentificador(identificador: string): Promise<IbcRecord | null>;
  markIbcDataLimite(ibcId: string): Promise<IbcRecord>;
  findAlocacaoByIbcId(ibcId: string): Promise<AlocacaoIbcRecord | null>;
  findAlocacaoById(id: string): Promise<AlocacaoIbcRecord | null>;
  listAlocacoesByCargaId(cargaId: string): Promise<AlocacaoIbcRecord[]>;
  listVinculadosPaleta(cargaId: string): Promise<IbcVinculadoPaleta[]>;
  listCandidatosPaleta(): Promise<IbcCandidatoPaleta[]>;
  listCompatibilidadePorIds(ids: readonly string[]): Promise<IbcParaCompatibilidade[]>;
  listPlacaPaletaPorIbcIds(ids: readonly string[]): Promise<Map<string, IbcPlacaPaleta>>;
  findExpedicaoByCargaId(cargaId: string): Promise<ExpedicaoIbcRecord | null>;
  findPlacaByCargaId(cargaId: string): Promise<string | null>;
  createAlocacao(data: CreateAlocacaoIbcData): Promise<AlocacaoIbcRecord>;
  deleteAlocacao(id: string): Promise<void>;
  fecharExpedicao(data: FecharExpedicaoIbcData): Promise<ExpedicaoIbcRecord>;
}
