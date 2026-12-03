export interface PedidoCodRepLookup {
  findCodRepByNumPeds(numPeds: readonly number[]): Promise<ReadonlyMap<number, number>>;
}
