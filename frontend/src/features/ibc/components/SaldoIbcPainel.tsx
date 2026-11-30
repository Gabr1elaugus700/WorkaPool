import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { PedidoLancamentoSaldo, SaldoVendedorIbc } from "../types/saldoIbc.types";

type Props = {
  vendedores: readonly SaldoVendedorIbc[];
  podeAjustar: boolean;
  enviando: boolean;
  erro: string | null;
  onRegistrar: (pedido: PedidoLancamentoSaldo) => void;
};

function rotuloRepresentante(codRep: number | null): string {
  return codRep == null ? "Sem representante" : `Representante ${codRep}`;
}

function enviar(event: FormEvent<HTMLFormElement>, pedido: PedidoLancamentoSaldo, onRegistrar: Props["onRegistrar"]) {
  event.preventDefault();
  onRegistrar(pedido);
  event.currentTarget.reset();
}

export default function SaldoIbcPainel({ vendedores, podeAjustar, enviando, erro, onRegistrar }: Props) {
  const [motivos, setMotivos] = useState<Record<string, string>>({});
  const motivo = (chave: string) => motivos[chave] ?? "";
  const guardar = (chave: string, valor: string) => setMotivos((atual) => ({ ...atual, [chave]: valor }));

  return (
    <div className="space-y-4">
      {erro ? <p className="text-sm text-destructive">{erro}</p> : null}
      {vendedores.map((vendedor) => (
        <section key={vendedor.codRep ?? "sem"} className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
          <header className="flex items-baseline justify-between gap-3 border-b border-border px-4 py-3">
            <h2 className="text-base font-semibold text-foreground">{rotuloRepresentante(vendedor.codRep)}</h2>
            <p className="text-sm tabular-nums text-foreground">Saldo {vendedor.saldo}</p>
          </header>
          <ul className="divide-y divide-border">
            {vendedor.clientes.map((cliente) => {
              const chaveCliente = `${vendedor.codRep ?? "sem"}:${cliente.codCli ?? ""}`;
              return (
                <li key={chaveCliente} className="space-y-3 px-4 py-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="text-sm font-medium text-foreground">{cliente.cliente}</p>
                    <p className="text-sm tabular-nums text-muted-foreground">Saldo {cliente.saldo}</p>
                  </div>
                  {cliente.dividasEmAberto.length > 0 ? (
                    <p className="text-sm text-muted-foreground">
                      Em aberto: {cliente.dividasEmAberto.map((item) => item.identificador ?? item.ibcId).join(", ")}
                    </p>
                  ) : null}
                  {podeAjustar && cliente.dividasEmAberto.length > 0 ? (
                    <form
                      className="flex flex-wrap items-end gap-2"
                      onSubmit={(event) => {
                        const dados = new FormData(event.currentTarget);
                        enviar(event, {
                          tipo: "CREDITO_RETORNO",
                          ibcId: String(dados.get("ibcId")),
                          motivo: motivo(`${chaveCliente}:credito`),
                        }, onRegistrar);
                      }}
                    >
                      <label className="text-sm text-foreground">
                        Crédito por retorno
                        <select name="ibcId" className="mt-1 block rounded-md border border-input bg-background px-2 py-1.5 text-sm" required>
                          {cliente.dividasEmAberto.map((item) => (
                            <option key={item.ibcId} value={item.ibcId}>{item.identificador ?? item.ibcId}</option>
                          ))}
                        </select>
                      </label>
                      <Input
                        aria-label={`Motivo do crédito de ${cliente.cliente}`}
                        value={motivo(`${chaveCliente}:credito`)}
                        onChange={(event) => guardar(`${chaveCliente}:credito`, event.target.value)}
                        required
                      />
                      <Button type="submit" size="sm" disabled={enviando}>Registrar crédito</Button>
                    </form>
                  ) : null}
                  {podeAjustar && cliente.codCli ? (
                    <form
                      className="flex flex-wrap items-end gap-2"
                      onSubmit={(event) => {
                        const dados = new FormData(event.currentTarget);
                        enviar(event, {
                          tipo: "ABATIMENTO",
                          codRep: vendedor.codRep,
                          codCli: cliente.codCli!,
                          quantidade: Number(dados.get("quantidade")),
                          motivo: motivo(`${chaveCliente}:abatimento`),
                        }, onRegistrar);
                      }}
                    >
                      <label className="text-sm text-foreground">
                        Abatimento
                        <Input name="quantidade" type="number" min={1} step={1} required className="mt-1 w-24" />
                      </label>
                      <Input
                        aria-label={`Motivo do abatimento de ${cliente.cliente}`}
                        value={motivo(`${chaveCliente}:abatimento`)}
                        onChange={(event) => guardar(`${chaveCliente}:abatimento`, event.target.value)}
                        required
                      />
                      <Button type="submit" size="sm" variant="outline" disabled={enviando}>Abater</Button>
                    </form>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {podeAjustar && vendedor.codRep != null ? (
            <form
              className="flex flex-wrap items-end gap-2 border-t border-border px-4 py-3"
              onSubmit={(event) => {
                const dados = new FormData(event.currentTarget);
                const codCli = String(dados.get("codCli") ?? "");
                enviar(event, {
                  tipo: "AJUSTE",
                  codRep: vendedor.codRep!,
                  codCli: codCli || null,
                  quantidade: Number(dados.get("quantidade")),
                  motivo: motivo(`${vendedor.codRep}:ajuste`),
                }, onRegistrar);
              }}
            >
              <label className="text-sm text-foreground">
                Ajuste
                <Input name="quantidade" type="number" step={1} required className="mt-1 w-24" />
              </label>
              <label className="text-sm text-foreground">
                Cliente
                <select name="codCli" className="mt-1 block rounded-md border border-input bg-background px-2 py-1.5 text-sm">
                  <option value="">Sem cliente</option>
                  {vendedor.clientes.filter((item) => item.codCli).map((item) => (
                    <option key={item.codCli} value={item.codCli ?? ""}>{item.cliente}</option>
                  ))}
                </select>
              </label>
              <Input
                aria-label={`Motivo do ajuste do representante ${vendedor.codRep}`}
                value={motivo(`${vendedor.codRep}:ajuste`)}
                onChange={(event) => guardar(`${vendedor.codRep}:ajuste`, event.target.value)}
                required
              />
              <Button type="submit" size="sm" variant="outline" disabled={enviando}>Lançar ajuste</Button>
            </form>
          ) : null}
        </section>
      ))}
    </div>
  );
}
