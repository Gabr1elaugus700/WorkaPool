# 0001. Chegaram a mais: quantidade no Fechar viagem, resolução na Entrada no pátio

## Status

Accepted

## Context

At Fechar viagem, Chegaram a mais had become a list of lines: each extra container carried an identificador or “sem identificador”. The close planned Abertura abatement, Crédito de container, or a Stage de troca with origem `CHEGARAM_A_MAIS` in the same transaction. The Fechar viagem UI echoed that model with identificador input and Excedente rows.

Yard practice is different. On the paper, extras are only a count (“five more came on the truck”). Identity, Data limite de uso, homologação and grupo are decided when the container is at Entrada no pátio — the same place that already holds Retornou and Stage de troca cadastro. Identifying at Fechar viagem duplicated that work, produced Excedente lists that are not cadastro, and fought the operator’s mental model.

Alternatives considered:

1. Keep identifying at Fechar viagem (status quo). Fast for known codes; wrong for blanks; keeps Excedente UI on the close screen.
2. Quantity only at Fechar viagem; every unit becomes an anonymous card at Entrada no pátio; origin (Abertura / Venda) or new cadastro happens there.
3. Quantity only, but force a post-cadastro debt modal for every new IBC. Rejected: a new IBC never stayed with a client and must not close an Abertura.

## Decision

Chegaram a mais at Fechar viagem is only a non-negative integer, edited with `+` / `−`. No identificador. No Excedente rows. The Retornou no caminhão title is Viajou e voltou plus that quantity; Viajou e ficou is outside that title.

On Fechar viagem, the integer is persisted and N anonymous cards open on Entrada no pátio of that carga. Those cards are not Stage de troca. Stage de troca remains the Troca futura path (outbound carga, IBC that stayed, cliente, pedido).

On each anonymous card, origin is optional and company-wide:

- Point the exact container that is an open Abertura → close that same container’s debt at the client where it stayed → that IBC’s Entrada for inspeção. Never another client’s debt; never another container under the same client. One container occupies at most one such card.
- Point a former Venda → Crédito de container → inspeção.
- Leave without origin → cadastro with the same fields as Gestão de IBC (data limite de uso, homologação, grupo) → that new IBC’s Entrada for inspeção; no Abertura closed.

Reabrir viagem still undoes an untouched close. It restores the Chegaram a mais quantity and removes anonymous cards still unresolved. It is refused after a concluded Entrada of that close, or after a new IBC was cadastrado on a Chegaram a mais card. Inspeções of that close must be cancelled (or never recorded). Cancelar inspeção e entrada is ADMIN/GERENTE_DPTO with double confirmation; it does not reopen the trip by itself. ALMOX cannot cancel.

Glossary terms Chegaram a mais and Reabrir viagem in the IBC CONTEXT were updated to match this decision.

## Consequences

- Conciliation save/close stop accepting per-line identificador for Chegaram a mais; the integer on ExpedicaoIbc is the source of truth for the count. Line/stage rows used only as “blank extras at close” give way to anonymous Entrada places created at close and resolved later.
- Abatement and Crédito de container for Chegaram a mais move from the Fechar viagem planner to Entrada no pátio commands (point Abertura / Venda, or cadastro).
- Stage de troca with origem `CHEGARAM_A_MAIS` is no longer how unidentified extras are born; Troca stages stay for Troca futura.
- Fechar viagem UI shrinks; Entrada no pátio grows (anonymous cards, origin search, Gestão-parity cadastro, cancel inspeção/entrada).
- Reabrir viagem and its refusals must treat cadastrado Chegaram a mais cards and cancelled inspeções explicitly; quantity returns to the open trip when reopen is allowed.
- Existing trips that already stored Chegaram a mais lines need a migration or read path agreed at implementation time; this ADR does not pick the storage table for the anonymous card.
