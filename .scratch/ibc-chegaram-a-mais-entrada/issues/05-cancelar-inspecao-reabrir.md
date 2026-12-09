# 05 — Cancelar inspeção/entrada + travas de Reabrir viagem

**Linear:** [WOR-89](https://linear.app/workapool/issue/WOR-89/cancelar-inspecaoentrada-travas-de-reabrir-viagem)

**Parent:** [WOR-84](https://linear.app/workapool/issue/WOR-84/chegaram-a-mais-quantidade-no-fechar-viagem-resolucao-na-entrada)

**Spec:** `backend/src/features/ibc/docs/adr/0001-chegaram-a-mais-quantidade-na-entrada.md`

**What to build:** ADMIN e GERENTE_DPTO cancelam, com dupla confirmação, a inspeção e a entrada desse fechamento. Cancelar não reabre a viagem sozinho: só desfaz inspeção e entrada para a reabertura voltar a ser possível. ALMOX não cancela. Reabrir exige entradas ainda pendentes, inspeções desse fechamento canceladas (ou nunca gravadas) e nenhum card de Chegaram a mais com IBC novo cadastrado; aí a quantidade volta ao `+` / `−` e cards intocados somem.

**Blocked by:** 01 — quantidade + cards; 02 — Apontar Abertura; 03 — Apontar Venda; 04 — Cadastrar IBC novo

**Status:** blocked

**Seam:** Reabrir viagem + cancelar inspeção/entrada. Testar esses dois comandos públicos e a recusa por papel.

- [ ] ADMIN/GERENTE_DPTO cancelam inspeção e entrada do fechamento com dupla confirmação; ALMOX recebe recusa.
- [ ] Cancelar não reabre a viagem; só depois disso Reabrir viagem pode rodar de novo.
- [ ] Entrada concluída sem cancelamento prévio recusa a reabertura.
- [ ] Card de Chegaram a mais com IBC novo cadastrado recusa a reabertura.
- [ ] Reabertura bem-sucedida restaura a quantidade de Chegaram a mais e remove cards ainda sem resolução; marcas de conciliação permanecem.
