/** Quantidade de containers na cópia do domínio: um fica no singular. */
export function rotuloQuantidade(quantidade: number): string {
  return quantidade === 1 ? "1 container" : `${quantidade} containers`;
}
