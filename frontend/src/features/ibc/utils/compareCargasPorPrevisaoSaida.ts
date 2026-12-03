type CargaOrdenavel = {
  previsaoSaida: string;
  codCar: number;
};

function diaPrevisto(value: string): string {
  return value.slice(0, 10);
}

/** Saída prevista mais próxima primeiro. Empate: menor código de carga. */
export function compareCargasPorPrevisaoSaida(a: CargaOrdenavel, b: CargaOrdenavel): number {
  const porDia = diaPrevisto(a.previsaoSaida).localeCompare(diaPrevisto(b.previsaoSaida));
  if (porDia !== 0) return porDia;
  return a.codCar - b.codCar;
}
