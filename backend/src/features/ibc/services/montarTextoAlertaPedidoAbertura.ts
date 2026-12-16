export type PedidoNovoNoAlerta = {
  numPed: string;
  codRep: number | null;
};

export type AberturaAnteriorNoAlerta = {
  codRep: number | null;
  quantidade: number;
};

function rotuloCodRep(codRep: number | null): string {
  return codRep === null ? "sem representante" : `representante ${codRep}`;
}

function rotuloQuantidade(quantidade: number): string {
  return quantidade === 1 ? "1 container" : `${quantidade} containers`;
}

function compararCodRep(a: number | null, b: number | null): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a - b;
}

export function montarTextoAlertaPedidoAbertura(input: {
  cliente: string;
  codCli: string;
  codCar: number;
  pedidosNovos: readonly PedidoNovoNoAlerta[];
  aberturas: readonly AberturaAnteriorNoAlerta[];
}): string {
  const pedidos = [...input.pedidosNovos].sort((a, b) =>
    a.numPed.localeCompare(b.numPed, "pt-BR", { numeric: true }),
  );
  const grupos = [...input.aberturas].sort((a, b) => compararCodRep(a.codRep, b.codRep));
  const pedidosTexto = pedidos
    .map((pedido) => `${pedido.numPed} (${rotuloCodRep(pedido.codRep)})`)
    .join("; ");
  const aberturasTexto = grupos
    .map((grupo) => `${rotuloCodRep(grupo.codRep)}: ${rotuloQuantidade(grupo.quantidade)}`)
    .join("; ");

  return [
    `Cliente ${input.cliente} (${input.codCli}) já tinha abertura quando a carga ${input.codCar} fechou.`,
    `Pedidos novos: ${pedidosTexto}.`,
    `Aberturas anteriores: ${aberturasTexto}.`,
  ].join("\n");
}
