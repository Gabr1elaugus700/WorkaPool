type PedidoBuscavel = {
  numPed: string;
  cliente: string;
};

function normalizarTexto(valor: string): string {
  return valor
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLocaleLowerCase("pt-BR")
    .replace(/\s+/g, " ")
    .trim();
}

function digitos(valor: string): string {
  return valor.replace(/\D/g, "");
}

/**
 * Texto vazio não restringe.
 * Com letra, o critério é o nome do cliente.
 * Sem letra, o critério é o número do pedido (dígitos) ou o nome que contém o texto.
 */
export function pedidoCombinaComBusca<T extends PedidoBuscavel>(
  pedido: T,
  texto: string,
): boolean {
  const consulta = normalizarTexto(texto);
  if (consulta.length === 0) {
    return true;
  }

  const nome = normalizarTexto(pedido.cliente);
  if (/\p{L}/u.test(consulta)) {
    return nome.includes(consulta);
  }

  const digitosConsulta = digitos(consulta);
  if (digitosConsulta.length === 0) {
    return true;
  }

  return (
    digitos(pedido.numPed).includes(digitosConsulta) ||
    nome.includes(consulta)
  );
}
