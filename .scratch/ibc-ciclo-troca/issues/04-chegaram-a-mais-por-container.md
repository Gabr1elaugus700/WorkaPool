# 04 — Chegaram a mais por container

**What to build:** Cada container que chegou a mais entra na Entrada no pátio. Se o código é o próprio container em aberto, a abertura dele fecha e não nasce dívida nova. Se ele tinha sido venda, fica nomeado como Crédito de container do vendedor daquele pedido, sem abater dívida. Se não tem código, vira Stage de troca e também não abate. Chegaram a mais não conta na quantidade do pedido.

**Blocked by:** 01 — Ciclo da troca identificada; 03 — Stage de troca e cadastro

**Status:** ready-for-agent

- [ ] Chegaram a mais deixa de ser um número: cada excedente é um container.
- [ ] Código que está em aberto abate essa Abertura, manda o container para inspeção na entrada e não abre dívida nova.
- [ ] Código que era Venda fica registrado como Crédito de container do representante do pedido daquela saída, entra na entrada e não abate nenhuma dívida.
- [ ] Sem identificador, nasce Stage de troca sem apontar uma Abertura e sem abater dívida.
- [ ] Chegaram a mais não entra na quantidade apontada do pedido.
- [ ] Usar o crédito para abater uma dívida fica fora deste ticket.
