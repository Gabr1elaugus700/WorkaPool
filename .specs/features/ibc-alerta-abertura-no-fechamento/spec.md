# Alerta de pedido com abertura: Abertura que existia no fechamento

## Problem Statement

O Alerta de pedido com abertura trata como Abertura anterior qualquer alocação com `emprestimoIniciadoEm` anterior ao fechamento e `encerradaEm` nulo ou igual ao fechamento. A leitura não olha o IBC. Um container baixado ou substituído, com a alocação ainda aberta, entra no texto e pode fazer o alerta nascer. Um container que já tinha voltado no instante exato do fechamento também entra.

## Solution

Na hora de gerar o alerta, a Abertura anterior passa a ser a que existia naquele fechamento. O use case aplica `ehAberturaNoFechamento`. O repositório só devolve a alocação e as colunas do IBC e restringe o intervalo de datas.

Quem voltou depois do fechamento continua no texto. Quem voltou no instante do fechamento, quem foi vendido, quem está baixado e quem foi substituído ficam de fora. Em viagem continua de fora porque não tem o instante em que ficou.

## User Stories

1. As a recipient, I want a baixado IBC with a ficou instant left out of the alert, so that a removed container is not an open debt.
2. As a recipient, I want a substituído IBC with a ficou instant left out of the alert, so that the container that was replaced does not count.
3. As a recipient, I want a container already back at the close instant left out, so that a return at Fechar Carga is not an Abertura that was still there.
4. As a recipient, I want a container that returns after the close to stay in the snapshot, so that the notice does not disappear when the container comes back.
5. As a recipient, I want that later return to leave the text unchanged, so that the alert stays the record of Fechar Carga.
6. As a recipient, I want a Venda left out even when the allocation has a ficou instant, so that sold packaging is not a prior Abertura.
7. As a recipient, I want Em viagem left out, so that a container on the truck does not raise the alert.
8. As a recipient, I want one real Abertura beside a baixado container at the same client to still raise one alert, counting only the real Abertura, so that the bad row does not hide the debt or inflate it.
9. As a recipient, I want a client whose only rows fail this predicate to get no alert, so that a closed debt does not look like a repeat shipment.
10. As a recipient, I want the rest of the alert unchanged, so that audience, dismiss, idempotency and the saldo stay as they are.

## Implementation Decisions

- The predicate is `ehAberturaNoFechamento(linha, fechadaEm)`, called by `GerarAlertasPedidoAbertura`. It is not `ehAberturaDoPainel`. The painel predicate requires custódia `CLIENTE` and an allocation still open now. A container that returned after the close has already changed both, and it must still count.
- A row counts when `emprestimoIniciadoEm` is set and earlier than `fechadaEm`, `encerradaEm` is null or later than `fechadaEm`, `motivoBaixa` is not `VENDA`, `baixadoEm` is null, and `convertedToContainerId` is null. Equality of `encerradaEm` and `fechadaEm` does not count.
- Current custódia is not a condition. The return after the close is expressed only by `encerradaEm > fechadaEm`.
- `listarAberturasNoFechamento` selects those IBC columns and may restrict the query to `emprestimoIniciadoEm < fechadaEm` and (`encerradaEm` null or `encerradaEm > fechadaEm`). It does not call the predicate. The use case drops any row the predicate refuses. The quantity in the snapshot is the count of rows that pass, grouped by `codRep` as today.
- A client with no passing row produces no alert. A client with a mix produces one alert for the passing rows only.
- Venda and Em viagem stay out on the Fechar Viagem write path because that path stores `emprestimoIniciadoEm` null. The predicate still refuses a Venda row that has the instant. There is no history of baixa or substituição: a flag already set when the consumer runs excludes the row.
- Audience, snapshot wording, one alert per client per Carga, dismiss, replay and the absence of a saldo write do not change.

## Testing Decisions

The seam stays the generate-and-list use case against the test database. Extend the existing alert integration. Do not add a painel test or a browser test.

Cover at least:

- An IBC baixado, and an IBC substituído, each with `emprestimoIniciadoEm` before the close and an allocation still open: no alert.
- `encerradaEm` equal to `fechadaEm`: no alert.
- `encerradaEm` after `fechadaEm`: one alert, and closing the allocation afterwards does not rewrite the text.
- A Venda row with `motivoBaixa` `VENDA` and a ficou instant: no alert.
- The same client with one passing Abertura and one baixado row: one alert whose prior quantity is 1.

## Out of Scope

- Moving `ehAberturaDoPainel` out of `IbcAberturaRepository`. The painel read stays as it is.
- Treating every Prisma `P2002` as a replay of `ProcessedEvent`.
- Rebuilding the alert from historical custódia. Only the columns above are read.
- Backfill of alerts already written.
- Audience, dismiss, home order, saldo, and Aviso ao Representante.

## Further Notes

This corrects the alert introduced for the home notice. The painel and the alert do not share one predicate: the painel reads what is open now, and the alert reads what was an Abertura at Fechar Carga. `ehAberturaDoPainel` remains the live list. `ehAberturaNoFechamento` is only the snapshot.
