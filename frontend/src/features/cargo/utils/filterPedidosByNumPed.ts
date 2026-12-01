type PedidoComNumero = {
  numPed: string;
};

function digitosDoNumero(valor: string): string {
  return valor.replace(/\D/g, "");
}

export function filterPedidosByNumPed<T extends PedidoComNumero>(
  pedidos: readonly T[],
  numeroPedido: string,
): T[] {
  const digitos = digitosDoNumero(numeroPedido);
  if (digitos.length === 0) {
    return [...pedidos];
  }

  return pedidos.filter((pedido) => pedido.numPed.includes(digitos));
}
