# Reabrir viagem

## Problem Statement

Depois do Fechar viagem a carga sai de Em viagem e fica em Entrada no pátio. A conciliação passa a ser só consulta. Se o apontamento ficou errado (Ficou, Retornou, Troca, Chegaram a mais), ADMIN e GERENTE_DPTO não têm como voltar a viagem para Em viagem e corrigir a entrada. GERENTE_DPTO nem abre o quadro de Expedição IBC.

## Solution

ADMIN e GERENTE_DPTO reabrem a viagem inteira pela seta âmbar do card de Entrada no pátio. A carga volta para a coluna Em viagem, as entradas ainda pendentes são canceladas, e a conciliação fica editável de novo para um novo Fechar viagem. GERENTE_DPTO passa a ver o quadro. ALMOX continua operando a entrada e não reabre a viagem.

## User Stories

1. As a GERENTE_DPTO, I want to open Expedição IBC, so that I can see cargas in Aguardando expedição, Em viagem and Entrada no pátio.
2. As a GERENTE_DPTO, I want the three columns to load for me, so that the board is not an empty or forbidden screen.
3. As an ALMOX, I want to keep preparing, conciliating, closing, inspecting and concluding the entrada, so that the yard flow does not change for me.
4. As a LOGISTICA, I want Expedição IBC to stay hidden, so that this reopen does not widen my access.
5. As an ADMIN, I want one action on the Entrada no pátio card of a carga, the amber arrow, so that I reopen the viagem and not a single container.
6. As a GERENTE_DPTO, I want that same action, so that I can send the carga back when the close was wrong.
7. As an ALMOX, I want that action hidden, so that I cannot undo a close from the yard screen.
8. As an ADMIN, I want the action to ask for confirmation before it runs, so that a click does not cancel pending entradas by accident.
9. As an ADMIN, I want the confirmation to say the viagem returns to Em viagem, pending entradas are cancelled, and the conciliação can be corrected, so that I know what the retrocesso does.
10. As an ADMIN, I want a successful reopen to show the carga in Em viagem, so that I can open Fechar viagem and fix the marks.
11. As an ADMIN, I want the saved conciliação marks to remain, so that I edit the wrong lines instead of pointing every container again.
12. As an ADMIN, I want Chegaram a mais lines of that viagem to remain, so that the recount is still there to correct.
13. As an ADMIN, I want a viagem that was never closed to be refused, so that an open trip is not rewritten.
14. As an ADMIN, I want a second reopen of an already open viagem to be refused, so that the retrocesso runs only while the carga is in Entrada no pátio.
15. As an ALMOX, I want the reopen call itself refused, so that hiding the button is not the only guard.
16. As a GERENTE_DPTO, I want Inspecionar and Concluir entrada hidden on that dialog, so that I do not start a yard inspection I cannot finish.
17. As an ALMOX, I want Inspecionar and Concluir entrada to stay on each container card, so that a pending entrada can still be finished when nobody reopens the viagem.
18. As an ADMIN, I want every Entrada no pátio still pending from this Fechar viagem to be cancelled, so that those IBCs leave the entrada queue.
19. As an ADMIN, I want inspections recorded against those pending entradas to be removed with them, so that a cancelled entrada does not keep a mid-entry result.
20. As an ADMIN, I want a container marked Retornou to return to Em viagem with its allocation on this carga open again, so that it is on the truck until the next close.
21. As an ADMIN, I want a container that Ficou as Venda to return to Em viagem without motivo de baixa and without the close timestamp, so that it is not sold until the viagem is closed again.
22. As an ADMIN, I want a container that Ficou as Empréstimo to return to Em viagem without Prazo de devolução, so that the 90 days start only on the next close.
23. As an ADMIN, I want the outbound container of a Troca to return to Em viagem without the link to the inbound and without the prazo, so that the swap is not sealed.
24. As an ADMIN, I want the identified container that came back on a Troca realizada to return to Custódia no Cliente with its Abertura open again, so that the debt that this close settled is open until the next close.
25. As an ADMIN, I want an identified Chegaram a mais that was an Abertura to return to Custódia no Cliente the same way, so that the credit of that return is undone.
26. As an ADMIN, I want an identified Chegaram a mais that was a Venda to be a Venda in Custódia no Cliente again, so that the packaging sale is not cleared by a close we are undoing.
27. As an ADMIN, I want the inbound of a legacy Troca that was already in the yard to return to Pátio, inapto Aguardando inspeção, so that it is not left in Entrada.
28. As an ADMIN, I want Data limite de uso that is already due to stay Inapto for that reason, so that the reopen does not mark a expired container Apto.
29. As an ADMIN, I want every Stage de troca of this viagem that was not cadastrado yet to be removed, so that Entrada no pátio does not keep a card for a close that no longer exists.
30. As an ADMIN, I want the reopen refused when any Stage de troca of this viagem already has a cadastrado IBC, so that a container created from that stage is not orphaned.
31. As an ADMIN, I want the reopen refused when any entrada opened by this close is already concluded, so that an IBC already back in Pátio is not pulled onto the truck.
32. As an ADMIN, I want the reopen refused when a container is not in the custody this close left (Entrada for what came back, Cliente for what stayed), so that a later movement is not overwritten.
33. As an ADMIN, I want the Saldo debts written by this close removed, so that the representative does not keep a debt for a viagem that is open again.
34. As an ADMIN, I want the Crédito de container written by this close removed, so that a former Venda that arrived as Chegaram a mais is not credited twice if we close again.
35. As an ADMIN, I want the Crédito de retorno written by this close removed, so that the Abertura of the container that came back is open again.
36. As an ADMIN, I want the reopen refused when a later Saldo movement exists for one of those containers, so that a newer debt or credit is not deleted.
37. As a sales representative, I want the aviso of this close removed, so that I am not notified about a viagem that went back to Em viagem.
38. As an ADMIN, I want an unpublished Viagem fechada event of this expedição removed, so that the aviso consumer does not recreate the notice after the reopen.
39. As an ADMIN, I want a later Fechar viagem of the same carga to be accepted with the corrected marks, so that the retrocesso is a way to reprocess the entrada and not a dead end.
40. As an ADMIN, I want one confirmation and one request per carga, so that N containers on the card do not offer N ways to reopen the same viagem.

## Implementation Decisions

- The retrocesso is the viagem, identified by the carga. It is not a per-IBC cancel of Entrada no pátio.
- One command, no body: reabrir a viagem fechada daquela carga. Success returns the carga number and the expedição id. The conciliação is not rewritten.
- Who may call it: ADMIN and GERENTE_DPTO. ALMOX, LOGISTICA and every other role receive 403 `IBC_VIAGEM_REABERTURA_FORBIDDEN`. The button is shown only to the two roles that may call it.
- Who may see the board: ADMIN, ALMOX and GERENTE_DPTO. The three list endpoints of the board accept GERENTE_DPTO. Preparing, saving conciliação, Fechar viagem, opening an entrada, inspecting and concluding an entrada stay ADMIN and ALMOX. The list of Entrada no pátio uses a read permission; the existing operate permission is not widened.
- The action lives once on the Entrada no pátio card of the carga: the amber arrow, with a confirmation. Copy, in pt-BR: the viagem returns to Em viagem, pending entradas are cancelled, and the conciliação can be corrected. On success the board refreshes and the carga is in Em viagem. GERENTE_DPTO does not see Inspecionar or Concluir entrada on the entrada dialog. ALMOX does not see the arrow.
- One transaction. Nothing is written if a refusal applies. Refusals, in order after the role check:
  - Viagem not closed: 409 `IBC_VIAGEM_NAO_FECHADA`.
  - Any entrada opened by this close already concluded: 409 `IBC_REABERTURA_ENTRADA_CONCLUIDA`.
  - Any Stage de troca of this expedição with a cadastrado IBC: 409 `IBC_REABERTURA_STAGE_CADASTRADO`.
  - Custody does not match the close (what came back is not Entrada, what stayed is not Cliente): 409 `IBC_REABERTURA_ESTADO_DIVERGENTE`.
  - A Saldo movement for an affected container exists after this close: 409 `IBC_REABERTURA_SALDO_POSTERIOR`.
- What the transaction undoes, derived from the marks already stored (the planner is not run again, because custody and allocations no longer match its preconditions):
  - Delete inspections tied to the pending entradas of this close, then delete those entradas.
  - Retornou: custody Em viagem, allocation of this carga open. Aptitude Apto, unless Data limite de uso is already the inaptidão reason or is due, in which case it stays Inapto Data limite.
  - Ficou as Venda: custody Em viagem, no motivo de baixa, no close timestamp on the baixa.
  - Ficou as Empréstimo and the outbound of a Troca: custody Em viagem, no Prazo de devolução, no troca link written by this close.
  - Identified inbound that was at the client (Troca realizada or Chegaram a mais that was an Abertura): custody Cliente, that allocation open again.
  - Chegaram a mais that was a Venda: motivo de baixa Venda and custody Cliente again. The original baixa timestamp is not stored anywhere else, so it stays empty. That loss is accepted.
  - Legacy Troca inbound that was in the yard: custody Pátio, inapto Aguardando inspeção, unless Data limite applies.
  - Delete Stage de troca rows of this expedição.
  - Delete Saldo rows of this close: debts and container credits of this expedição, and the return credit written at the close instant for the container that came back. A return credit that belongs to an older expedição and was not written at this close stays.
  - Delete representative notices of this expedição.
  - Delete the Viagem fechada outbox row of this expedição when it is not published yet. A published event is left as history. Notices are what the representative stops seeing. The next close can insert notices again because the unique pair of expedição and pedido is free.
  - Clear who closed the viagem and when. Marks and Chegaram a mais lines stay.
- No schema change. The contract of the new command is added beside the Fechar viagem contract.
- Domain language in the IBC context: Reabrir viagem is the undo of Fechar viagem while every entrada of that close is still pending and no Stage de troca of that viagem has been cadastrado. It is not a new custody and it does not rewrite Sapiens.

## Testing Decisions

A good test asserts the viagem the caller gets back and the refusals, not the order of queries. One seam: the Reabrir viagem use case. The repository is a fake. The HTTP adapter and the card arrow are not a second seam; they only forward the role, the carga number, and the confirmation.

Prior art is the Fechar viagem use case tests: a closed Retornou is reopened to Em viagem with the allocation open, the close timestamp cleared, and the marks still there; GERENTE_DPTO is accepted; ALMOX is forbidden; a concluded entrada, a cadastrado stage, and a viagem that is still open refuse without writing.

The navigation list that today expects GERENTE_DPTO without Expedição IBC is updated so the board is visible to that role and still hidden from LOGISTICA.

## Out of Scope

- Reopening a single container and leaving the viagem closed.
- Reopening after an entrada of this close was concluded, or after a Stage de troca was cadastrado.
- Letting ALMOX or LOGISTICA reabrir, or letting LOGISTICA see the board.
- Restoring the original timestamp of a Venda that this close had cleared.
- Rewriting or compensating a Viagem fechada event that was already published, beyond deleting the notices and the unpublished outbox row.
- Changing the conciliação marks, the Chegaram a mais lines, or anything in Sapiens.
- A new custody, a new kanban column, or a history screen of reopens.

## Further Notes

The arrow sits once on the carga card in Entrada no pátio. Putting it on every container row would offer the same viagem command once per container.

A published event can still be consumed after the notices were deleted and insert a stale aviso. The insert ignores duplicates. The window is the time between publish and consume. The next Fechar viagem then skips that pedido. Deleting unpublished outbox rows is the guard for the common case, when the reopen happens before the publisher runs.
