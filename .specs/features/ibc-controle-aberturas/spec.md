# Controle IBC: painel de aberturas e alerta de pedido com abertura

## Problem Statement

Quem vende e quem guarda o pátio não vê, numa tela só, quais containers ainda estão no cliente e há quanto tempo. O Controle IBC reparte isso em três abas (avisos do Fechar Viagem, empréstimos só depois do prazo, e a conta de saldo). ALMOX não entra na lista de atraso. Um cliente que já está com container pode receber outro pedido de container numa carga que acabou de fechar, e ninguém é avisado na tela inicial enquanto ainda dá para segurar a saída.

## Solution

O Controle IBC vira um painel. A primeira linha são quatro cards com a quantidade de containers em aberto. Abaixo, um bloco por cliente e, dentro, uma linha por container, da data em que ficou no cliente até a mais recente. A cor da linha é a Faixa do prazo: no prazo, atenção ou prazo vencido. VENDAS vê só o próprio codRep. ALMOX, ADMIN, GERENTE_DPTO e LOGISTICA veem todos, com o representante na linha.

Na tela inicial, acima do estoque, nasce um Alerta de pedido com abertura quando o Fechar Carga inclui pedido de container para um cliente que já tinha Abertura. Cada pessoa dispensa o próprio alerta. O saldo continua na tela de correção, aberta por um botão, sem aba.

## User Stories

1. As a sales representative, I want the Controle IBC to be one page, so that I do not hunt the debt across avisos, atraso and saldo.
2. As a sales representative, I want four cards — total, no prazo, atenção and prazo vencido — so that I see how many containers are out before I read the names.
3. As a sales representative, I want those cards to count containers, so that a client with two containers counts as two.
4. As a sales representative, I want the cards to count only my codRep, so that a colleague’s container does not inflate my numbers.
5. As a sales representative, I want one block per client, so that the page reads as a client list and not as a flat dump of identifiers.
6. As a sales representative, I want each container of that client on its own line under the block, so that two Aberturas stay two obligations.
7. As a sales representative, I want the lines ordered from the oldest stay to the newest, so that the container waiting longest is first.
8. As a sales representative, I want the date on the line to be the day the container ficou no cliente, so that I am not looking at the day the truck left the yard.
9. As a sales representative, I want the days at the client on that same line, so that the color has a number next to it.
10. As a sales representative, I want 0–29 days shown as no prazo, so that a recent stay is not painted as urgent.
11. As a sales representative, I want 30–89 days shown as atenção, so that a stay in the second half of the prazo stands out before it expires.
12. As a sales representative, I want 90 days or more shown as prazo vencido, so that a stay that has reached the Prazo de devolução is red.
13. As a sales representative, I want each container to carry its own faixa, so that one client can show no prazo and prazo vencido together.
14. As a sales representative, I want the client block to show the client name, the container count and the worst faixa, so that a red container is visible without opening every line.
15. As a sales representative, I want client blocks ordered by the oldest container I am allowed to see, so that the longest wait is at the top.
16. As a sales representative, I want a Venda left out of the cards and the list, so that packaging that was sold is not a debt.
17. As a sales representative, I want an Empréstimo, a Troca futura and the container that stayed in a Ciclo da troca on the list, so that every Abertura is visible before and after the prazo.
18. As a sales representative, I want a container that is still Em viagem left out, so that a container on the truck is not yet a debt at the client.
19. As a sales representative, I want an empty painel to show zero on every card and say that no container is with a client, so that an empty book is not an error.
20. As an ALMOX user, I want to open the same painel, so that the yard can see active debts the atraso list currently refuses.
21. As an ALMOX user, I want every Abertura, with the representante on each line, so that I know which seller owns which client.
22. As an ADMIN, I want the same full painel as ALMOX, so that I can see every open container.
23. As a GERENTE_DPTO, I want the same full painel, so that I can see every seller’s open containers.
24. As a LOGISTICA user, I want the same full painel, so that the role that already reads atraso and saldo does not lose the list.
25. As a USER or MOTORISTA, I want Controle IBC to stay closed, so that roles outside this work do not read the debts.
26. As a sales representative with no valid codRep, I want an empty painel, so that a missing representative is not treated as “everyone”.
27. As an ALMOX user, I want a button that opens the existing saldo correction screen, so that abatimento and ajuste stay available without a tab on this page.
28. As an ADMIN, I want that saldo screen to keep today’s rules for who may post a correction, so that this painel does not become a ledger.
29. As a sales representative, I want the home page to show an Alerta de pedido com abertura above the stock list, so that a new container Pedido for a client who already has an Abertura is the first thing I see.
30. As a sales representative, I want that alert when Fechar Carga puts a container Pedido (Venda or Empréstimo) on a client who already had an Abertura, so that the warning exists before preparação.
31. As a sales representative of the new Pedido, I want the alert even when the open containers belong to another representative, so that I know I am sending another container to a client who already has one.
32. As the representative who already has the Abertura, I want the same alert, so that I know a colleague’s Pedido just landed on my client.
33. As a GERENTE_DPTO, I want every such alert, so that the department sees the priority even when neither seller opens the home page.
34. As an ADMIN, I want every such alert, so that administration sees the same priority.
35. As an ALMOX user, I want no home alert, so that the yard is not on the notification list.
36. As a LOGISTICA user, I want no home alert, so that closing the Carga does not also subscribe me to the notice.
37. As a recipient, I want one alert per client per Carga, so that two container Pedidos of the same client on the same Carga are one notice.
38. As a recipient, I want the alert to name the client, the Carga, the new Pedidos, how many containers were already there and which representative each belonged to, so that I can act without opening the other seller’s painel.
39. As a recipient, I want to dismiss only my own copy, so that my colleague still sees the notice.
40. As a recipient, I want the alert to stay after the container comes back until I dismiss it, so that it is a record of what happened and not a live balance.
41. As a recipient, I want a later Carga for the same client to create a new alert, so that dismissing Monday’s notice does not hide Tuesday’s shipment.
42. As a recipient, I want the text to stay as it was at Fechar Carga, so that a return after the close does not rewrite the notice.
43. As a GERENTE_DPTO, I want a new container Pedido with no codRep to still alert me, the other open representatives and ADMIN, so that a missing seller does not drop the notice.
44. As a sales representative, I want no alert when the client had no Abertura at Fechar Carga, so that a first container is not announced as a repeat.
45. As a sales representative, I want no alert from a container that was only Em viagem, so that the truck is not treated as a debt.
46. As a sales representative, I want no alert from a Pedido that is not a container line, so that a chemical order alone does not raise it.
47. As a recipient, I want a replay of the same Fechar Carga not to create a second alert, so that the consumer can retry safely.
48. As a user who could not receive the alert when it was born, I want not to see it later, so that a new account does not inherit old notices.
49. As a recipient with several alerts, I want the newest Carga first, so that the latest shipment is the priority.
50. As an ALMOX user, I want the old atraso and avisos tabs gone, so that the painel is the only Controle IBC reading of the debt.
51. As a sales representative, I want the old “ficou no cliente” inbox off this page, so that the live Aberturas replace that list.
52. As a USER, I want the saldo correction screen to remain on its own address for the roles that already read it, so that removing the tab does not hide the ledger.

## Implementation Decisions

- Vocabulary follows the IBC glossary. The painel lists **Aberturas**. The home notice is an **Alerta de pedido com abertura** (ADR 0002). **Saldo por vendedor** is not the count, not the alert, and not stock. **Aviso ao Representante** keeps being born at Fechar Viagem and is no longer a tab of this page.
- An Abertura on this painel is one IBC in Custódia no Cliente, without motivo de venda, not baixado, not substituído, with an open allocation that has the Fechar Viagem instant the container ficou (`emprestimoIniciadoEm`). Empréstimo, Troca futura and the container that stayed in a Ciclo da troca all qualify. Venda does not. Em viagem does not. A row without that instant is left off the painel.
- Days at the client are whole UTC days from that instant down to the read clock. No prazo is 0–29, atenção is 30–89, prazo vencido is 90 or more. A negative span from clock skew counts as 0, no prazo. This is not the old atraso predicate (`venceEm < now`): the exact 90-day instant is already prazo vencido.
- The painel response is one document, already scoped to the caller. Cards are counts of those lines. Clients are groups by codCli. Each group carries the display name, the line count and the worst faixa (prazo vencido, then atenção, then no prazo). Lines inside the group are oldest ficou first, then identificador. Groups are ordered by that oldest visible ficou, then by name. A missing client name does not drop the group.

```ts
{
  cards: { total: number; noPrazo: number; atencao: number; prazoVencido: number };
  clientes: Array<{
    codCli: string | null;
    cliente: string | null;
    quantidade: number;
    piorFaixa: "NO_PRAZO" | "ATENCAO" | "PRAZO_VENCIDO";
    ibcs: Array<{
      identificador: string;
      ficouEm: string;
      diasNoCliente: number;
      faixa: "NO_PRAZO" | "ATENCAO" | "PRAZO_VENCIDO";
      codRep: number | null;
    }>;
  }>;
}
```

- VENDAS with an integer codRep greater than zero receives only lines of that codRep. Any other VENDAS codRep receives an empty document. ADMIN, ALMOX, LOGISTICA and GERENTE_DPTO receive every line, and each line includes codRep. USER and MOTORISTA are forbidden. The scope is enforced in the use case.
- The page stops rendering the three tabs. The atraso and avisos addresses redirect to the painel. The saldo address stays, without those tabs. A button on the painel links there for every role that can already read the saldo. Who may post abatimento, ajuste or crédito does not change. The painel does not write the ledger.
- The alert is created from the existing Carga-fechada outbox, after the foto exists. The handler is idempotent per event. It does not run inside the cargo close and it does not call Sapiens again.
- A foto Pedido counts as a new container Pedido when its expected IBC quantity is above zero, Venda or Empréstimo, misto included. A Pedido IBC inválido (quantity zero) does not. The client key is codCli.
- An Abertura counts as already there when its ficou instant is before the Carga’s close and it had not been closed before that close. A container that returns after the close still counts. A container that was already back at close does not. Em viagem does not.
- One alert per codCli per Carga. The text is a snapshot: client, codCar, the new Pedidos (numPed and codRep), and the prior Aberturas grouped by codRep with a quantity. Later custody changes do not rewrite it.
- Recipients are snapshotted at creation: every VENDAS user whose codRep is the new Pedido’s codRep or the codRep of a prior Abertura, plus every GERENTE_DPTO user and every ADMIN user. ALMOX and LOGISTICA are not recipients. A person who qualifies twice gets one copy. A user created afterwards does not receive it. A new Pedido with no valid codRep still notifies the prior representatives, GERENTE_DPTO and ADMIN.
- Each recipient dismisses only their copy. Dismiss is idempotent. The home list is the caller’s copies not yet dismissed, newest Carga first, and it is rendered above the stock list. No e-mail, WhatsApp or push.
- Contracts are Zod, registered the same way as the other IBC routes. Reads that the caller may not perform are 403. Dismiss of an alert that is not that user’s copy is 404. Unauthenticated calls are 401.

## Testing Decisions

Two seams. One cannot see both behaviors: the painel is a read of Aberturas now, and the alert is a fact written at Fechar Carga and then dismissed per person.

The painel seam is the list use case against the test database, the same height as the empréstimos-em-atraso integration. A test arranges custody, allocations and representatives, calls the use case as a role, and asserts only the document: cards, client groups, line order, faixa, days, and who was excluded. It does not assert the query. A pure faixa helper is not a second seam.

Cases that seam must cover:

- Two Aberturas at one client, day 40 and day 100: one group, atenção then prazo vencido in the lines, cards 2 / 0 / 1 / 1, oldest line first.
- The 29 / 30 / 89 / 90 UTC boundaries named above.
- Venda, Em viagem, a closed allocation and a substituído IBC stay out.
- VENDAS sees and counts only its codRep. A second representative’s container at the same client is absent. An invalid codRep is an empty document.
- ALMOX, ADMIN, LOGISTICA and GERENTE_DPTO see both lines and the codRep. USER and MOTORISTA are refused.
- Client order follows the oldest visible ficou. A missing client name keeps the group.

The alert seam is the generate-and-list use case against the test database, the same height as the aviso-ao-representante integration. A test supplies a closed Carga (foto, codCli, close instant) and the Aberturas, runs the handler, and asserts recipients, snapshot text, dismiss and the absence of a saldo write. The cargo close itself, which talks to Sapiens, is not the seam. The outbox consumer is wiring: one test that a repeated event does not create a second alert is enough.

Cases that seam must cover:

- Client with an Abertura and a new Empréstimo Pedido: one alert for that seller, for the prior seller when they differ, for each GERENTE_DPTO and each ADMIN. Not for ALMOX or LOGISTICA.
- The same with a Venda (incluso) Pedido. A non-container Pedido and a Pedido IBC inválido create nothing.
- No Abertura at close, or only Em viagem: nothing.
- Two container Pedidos of one client on one Carga: one alert listing both.
- An Abertura closed before the close does not count. One closed after the close still counts, and the snapshot does not change when it closes.
- Dismiss removes the copy for that user only. A later Carga creates another alert. Replay does not.
- A Pedido without codRep still notifies the prior representatives, GERENTE_DPTO and ADMIN.
- No saldo lançamento is written.

The page that paints cards, colors and the dismiss control is not a third seam. The existing tab resolver is updated so the painel is the only Controle IBC section and the saldo screen is reached by the button, not by a tab.

## Out of Scope

- Posting abatimento, ajuste or crédito, and any change to who may post them.
- Using the saldo balance to create, rewrite or clear an alert.
- Stopping or rewriting Aviso ao Representante.
- Deleting the empréstimos-em-atraso read model. This page simply stops being a tab over it.
- E-mail, WhatsApp, push, or a bell in the header.
- A history of dismissed alerts.
- Backfill of Cargas already closed.
- Linking the alert into a filtered client on the painel.
- Showing numPed, Data limite de uso, or the truck-departure date on a painel line.
- Notifying ALMOX or LOGISTICA.
- A department filter inside GERENTE_DPTO. Every user with that role receives the alert.

## Further Notes

Faixa do prazo and Alerta de pedido com abertura are already in the IBC glossary. The context map separates the alert from Aviso ao Representante and from Saldo por vendedor. ADR 0002 records why the alert is born at Fechar Carga and why each user dismisses their own copy instead of the alert clearing when the container returns.

The painel replaces the three-tab reading of “who still has a container”. The saldo screen remains the quantity ledger. The home stock list remains the stock list.
