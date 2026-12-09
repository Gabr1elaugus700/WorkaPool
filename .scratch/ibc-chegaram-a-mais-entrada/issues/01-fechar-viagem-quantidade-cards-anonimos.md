# 01 — Fechar viagem: Chegaram a mais só quantidade + cards anônimos

**Linear:** [WOR-85](https://linear.app/workapool/issue/WOR-85/fechar-viagem-chegaram-a-mais-so-quantidade-cards-anonimos)

**Parent:** [WOR-84](https://linear.app/workapool/issue/WOR-84/chegaram-a-mais-quantidade-no-fechar-viagem-resolucao-na-entrada)

**Spec:** `backend/src/features/ibc/docs/adr/0001-chegaram-a-mais-quantidade-na-entrada.md`

**What to build:** No Fechar viagem, Chegaram a mais é só um total com `+` / `−`. Some identificador e a lista Excedente. O título Retornou no caminhão soma Viajou e voltou com Chegaram a mais (Viajou e ficou fica de fora). Ao fechar, a quantidade é gravada e nascem N cards anônimos na Entrada no pátio desta carga — não são Stage de troca. Reabrir devolve a quantidade ao `+` / `−` e remove cards ainda sem resolução. Neste ticket os cards ainda não resolvem origem nem cadastro.

**Blocked by:** None — can start immediately.

**Status:** ready-for-agent

**Seam:** Fechar viagem use case — inteiro + N cards anônimos na Entrada. Testar nesse use case (e o contrato HTTP que o expõe), não em planner interno.

- [ ] Fechar viagem edita Chegaram a mais só com `+` / `−`; não há campo Identificador nem linhas Excedente/Remover.
- [ ] O título Retornou no caminhão mostra Viajou e voltou + Chegaram a mais; Viajou e ficou não entra nesse total.
- [ ] Fechar com N extras grava o inteiro e abre N cards anônimos na Entrada desta carga.
- [ ] Esses cards não são Stage de troca (Troca futura continua no stage próprio).
- [ ] Reabrir viagem restaura a quantidade e remove cards ainda sem resolução; marcas de conciliação permanecem.
- [ ] Abertura, Crédito de container e cadastro de IBC novo neste card ficam para tickets seguintes.
