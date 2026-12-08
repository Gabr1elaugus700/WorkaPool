# Ciclo da troca e entrada do que voltou

## Problem Statement

No fechamento da viagem, marcar Troca trata o container que saiu como se a carga tivesse acabado. O container que voltou no lugar dele não aparece na Entrada no pátio, não espera cadastro nem inspeção, e a dívida de quem ficou no cliente não fica em aberto no Saldo.

Chegaram a mais é só um número. Um container que chegou a mais não entra no pátio. Se ele já estava em aberto, a dívida não é abatida. Se ele tinha sido venda, não nasce crédito para o vendedor daquela saída.

## Solution

ALMOX, ao marcar Troca, diz na hora se o container que voltou já está identificado ou se a troca é futura.

Quando a troca é identificada, o container que voltou tem a Abertura fechada e segue para a Entrada no pátio. O container que ficou no cliente vira a dívida, com o próprio Prazo de devolução de 90 dias. Essa dívida só cai na próxima troca, quando esse mesmo container voltar. O cliente pode ter várias dívidas, uma por container.

Quando o que voltou não é identificado na hora, o que ficou no cliente é Troca futura: a mesma dívida no Saldo, no representante e no cliente. Se o container já está no pátio, nasce um Stage de troca na entrada daquela carga, guardando a carga de saída, o container que ficou, o cliente e o pedido. O cadastro abre nesse card, mesmo dias depois, escolhe o grupo, pode ser Não homologado, e não abate quem ficou. A inspeção só roda depois do cadastro. Se nada voltou no caminhão, não nasce stage.

Chegaram a mais deixa de ser um inteiro. Cada excedente entra na Entrada no pátio. Se o código é o próprio container em aberto, a chegada abate essa Abertura. Se o código era uma Venda (embalagem inclusa), fica nomeado como Crédito de container do vendedor daquele pedido, sem abater dívida. Se não tem código, segue o Stage de troca.

Troca futura entra na quantidade apontada do pedido. A dívida não segura o Fechar viagem. Chegaram a mais não entra nessa conta.

## User Stories

1. As an ALMOX, I want the Troca click to ask whether the container already came back on this trip or the swap is future, so that a generic Troca mark cannot close the trip by itself.
2. As an ALMOX, I want Fechar viagem to refuse a Troca line that has not been classified as Troca realizada or Troca futura, so that every outbound container has a known fate.
3. As an ALMOX, I want an identified Troca realizada to name the container that came back by its identificador, so that the system can find that IBC and link it to the one that left.
4. As an ALMOX, I want the container that came back identified to have its Abertura closed, so that it stops being a debt in Saldo.
5. As an ALMOX, I want the container that stayed with the client on that swap to become the new Abertura, so that the client always keeps an open return until the next troca.
6. As an ALMOX, I want the example “30 stayed, 10 came back” to leave 30 open and close 10, so that the cycle matches the yard.
7. As an ALMOX, I want the container that came back identified to go to Entrada no pátio for inspeção, with no Stage de troca, so that a known IBC is not cadastrado again.
8. As an ALMOX, I want a code that is the same container of the line to be Retornou no caminhão, not Troca, so that a return of the same IBC is not recorded as a swap.
9. As an ALMOX, I want each container that stayed to get its own Prazo de devolução of 90 days from this Fechar viagem, so that two containers at the same client do not share one date.
10. As an ALMOX, I want that prazo to be the return date, not Data limite de uso, so that the asset’s last day in circulation is not used as the debt clock.
11. As a sales representative, I want each open container listed under me and under the client in Saldo, so that I see who still owes a return.
12. As a sales representative, I want a container whose Prazo de devolução has passed to show in Empréstimos em atraso, so that only the overdue ones are chased.
13. As an ALMOX, I want Ficou on an incluso Pedido to stay a Venda, with no prazo and no debt, so that packaging sold with the order does not look like a loan.
14. As an ALMOX, I want Troca futura on an incluso Pedido to still be a debt with 90 days, so that a promised swap is not treated as a sale.
15. As an ALMOX, I want a Troca futura with nothing on the truck to create no Stage de troca, so that Entrada no pátio only holds a container that is already in the yard.
16. As an ALMOX, I want that Troca futura to remain a Saldo debt of the container that stayed, so that the obligation is not forgotten just because no stage exists.
17. As an ALMOX, I want a container that came back without an identificador to create a Stage de troca on that carga together with the Troca futura debt, so that the yard has a place to cadastro it.
18. As an ALMOX, I want the stage to store the outbound carga, the container that stayed, the cliente and the pedido, so that a cadastro done days later is still linked to the right saída.
19. As an ALMOX, I want to open cadastro from that stage card, so that I do not have to remember which carga the container belongs to.
20. As an ALMOX, I want to choose the grupo on that cadastro, including Não homologado with a grupo or Container universal, so that the container that came back is not forced to copy the product of the one that stayed.
21. As an ALMOX, I want inspeção to be available only after that cadastro exists, so that the checklist is stored on a real IBC.
22. As an ALMOX, I want cadastro on the stage to link the new IBC to the container that stayed and not abate that Abertura, so that the debt waits for the next troca.
23. As an ALMOX, I want the new IBC to enter the pool with Aquisição troca, so that a container born from a swap is not recorded as a purchase.
24. As an ALMOX, I want Troca futura to count in the pedido’s quantidade apontada together with Ficou and Troca realizada, so that the trip can close when the paper matches the order.
25. As an ALMOX, I want a quantity difference to still require the existing confirmation, so that the debt does not replace the divergence check.
26. As an ALMOX, I want the Saldo debt not to block Fechar viagem, so that an open return does not keep the trip open.
27. As an ALMOX, I want each Chegaram a mais to be one container entering Entrada no pátio, so that an extra on the truck is not only a number.
28. As an ALMOX, I want an identified Chegaram a mais that is itself an Abertura to abate that same container and send it to inspeção, so that the container that was out is the one that came home.
29. As an ALMOX, I want that arrival not to open a new debt, so that an extra return does not leave another container at the client.
30. As an ALMOX, I want a Chegaram a mais that had been closed as Venda to be named as a Crédito de container of the representative of that Pedido’s saída, so that the seller who owns the order is the one who received it back.
31. As an ALMOX, I want that credit not to abate any open debt in this flow, so that applying the credit stays a later decision.
32. As an ALMOX, I want a Chegaram a mais without an identificador to become a Stage de troca, with cadastro then inspeção, and not to abate any debt, so that an unknown extra is not matched to a client by guesswork.
33. As an ALMOX, I want Chegaram a mais not to count toward the pedido quantity, so that extras do not look like containers that stayed on an order.
34. As an ALMOX, I want Retornou no caminhão to keep opening Entrada no pátio on the same company IBC, with no stage and no new debt, so that bringing the same container back is not a troca.
35. As an ALMOX, I want several open containers at one client to stay several lines, so that the cycle is per container and not a cap of one per client.
36. As an ADMIN, I want the same Fechar viagem actions as ALMOX, so that the role that already closes trips can run this flow.

## Implementation Decisions

- The behavior lives in the IBC Fechar viagem flow and in the cadastro that starts from a Stage de troca. Entrada no pátio and Saldo read what those two actions persist. Fechar Carga is untouched.
- A Troca line is classified before Fechar viagem: Troca realizada with an identificador, Troca realizada without an identificador, or Troca futura with nothing on the truck. Saving progress may keep the classification. The stage, the debt and the abatement are written only in the Fechar viagem transaction.
- Troca realizada with an identificador links that IBC to the container that left. The identified IBC’s Abertura closes. The container that stayed opens one Abertura: custódia no cliente, no motivo de venda, Prazo de devolução of 90 days from the close, one Saldo debt under the representative copied from the frozen Pedido and under the client. The identified IBC is queued in Entrada no pátio for inspeção. No stage is created.
- The identificador of a Troca realizada must be an IBC that is at the client and is not the container of that same line. The line’s own identificador is Retornou no caminhão.
- Troca futura always writes that same Saldo debt and prazo for the container that stayed, including when the Pedido is incluso. Ficou on an incluso Pedido remains Venda, with no debt and no prazo.
- A stage is created in the same transaction only when a container is already at the yard without an identificador. It stores the outbound carga, the container that stayed, the cliente and the pedido. It remains until cadastro. Troca futura with nothing on the truck stores no stage.
- Cadastro opened from the stage creates the IBC with Aquisição troca, grupo chosen by the operator, Homologado not required (Não homologado with grupo, or Container universal). The new IBC is linked to the container that stayed. The Abertura of the container that stayed stays open. Inspeção of that IBC is offered only after the IBC exists.
- Quantidade apontada of a Pedido is ficou + troca, Troca futura included. Chegaram a mais is outside that sum. An existing divergence confirmation still gates the close. An open Saldo debt does not.
- Chegaram a mais is a list of extra containers on the trip, not an integer. Each line is either an identificador or “sem identificador”.
- An identified Chegaram a mais whose identificador is an Abertura abates that Abertura and queues that IBC in Entrada no pátio. It does not open a new debt.
- An identified Chegaram a mais whose IBC was closed as Venda is stored as a Crédito de container attributed to the representative of the Pedido of that saída. The container still enters Entrada no pátio. No debt is abated.
- A Chegaram a mais without identificador creates a Stage de troca that does not point at an Abertura and does not abate one. Cadastro and inspeção follow the same order as the other stage.
- Data limite de uso is not read or written by this flow.
- Applying a Crédito de container to an Abertura is not implemented. The credit is only named and attributed.

## Testing Decisions

One seam: the Fechar viagem use case, the same unit seam that already plans the close, the Saldo debts and the Entrada no pátio openings. A test drives the marks and the Chegaram a mais lines and asserts only the outcome: which Abertura closed, which Abertura opened, the prazo, the stage payload, the named credit, and which IBCs were queued for entrada. It does not assert private planning helpers.

The stage cadastro is the only later action that cannot be seen at close time. It is tested on the cadastro use case that receives a stage: the IBC is born linked to the container that stayed, Aquisição is troca, Não homologado is accepted, and the Abertura is still open. Inspeção before that cadastro is refused.

A good test locks the external result of those two actions. Prior art is the existing Fechar viagem use case tests and the Entrada no pátio use case tests. UI tests are not a second seam.

Cases the Fechar viagem seam must cover:

- 30 stayed and 10 came back identified: 10’s Abertura closes, 30 opens with its own 90-day prazo, 10 is queued for entrada, no stage.
- Two containers stayed at one client: two debts, two prazos.
- Troca futura, incluso Pedido, nothing on the truck: debt and prazo, no stage. Ficou on another incluso line of the same carga: Venda, no debt.
- Unidentified container at the yard: debt of the one that stayed, plus a stage that carries carga, that container, cliente and pedido.
- Chegaram a mais identified as the open container: that Abertura closes, no new debt, queued for entrada.
- Chegaram a mais identified as a former Venda: a credit for that Pedido’s representative, no debt abated, queued for entrada.
- Chegaram a mais without identificador: a stage, no debt abated.
- Troca futura counts in the pedido quantity. Chegaram a mais does not. The debt does not block the close.
- Retornou no caminhão: entrada of that same IBC, no stage, no new debt.

The cadastro seam must cover: grupo chosen, Não homologado accepted, link to the container that stayed, Abertura still open, inspeção refused before cadastro.

## Out of Scope

- Using a Crédito de container to abate an Abertura. The credit is named and left unused.
- A Chegaram a mais integer with no per-container line.
- Matching an unidentified container to an Abertura by client, automatically.
- Showing Data limite de uso on the debt.
- A driver login or a change to the paper Relatório de Viagem.
- Fechar Carga, CargaDespacho, or the outbound preparation.
- Reopening a trip after Fechar viagem.
- Backfill of trips already closed.

## Further Notes

This replaces the earlier reading in which every Troca only inserted a stage, Chegaram a mais was only an integer, and a Troca followed the same custody as Ficou. The glossary of the IBC context and the context map already use Troca realizada, Troca futura, Abertura, Ciclo da troca, Stage de troca, Chegaram a mais, Crédito de container and Prazo de devolução in this sense.

The stage exists so the cadastro can happen on another day without the operator remembering the saída. The debt of the container that stayed is the memory in Saldo when there is no container in the yard.
