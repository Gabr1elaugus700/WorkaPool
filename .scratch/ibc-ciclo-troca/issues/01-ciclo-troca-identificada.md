# 01 — Ciclo da troca identificada

**What to build:** No Fechar viagem, ao marcar Troca, o ALMOX informa o container que voltou. Quem ficou no cliente vira a dívida, com prazo de 90 dias próprio. Quem voltou tem a abertura fechada e segue para a Entrada no pátio, para inspeção. Não nasce stage.

**Blocked by:** None — can start immediately.

**Status:** ready-for-agent

- [ ] O clique em Troca pede o identificador do container que voltou antes de a linha ficar classificada.
- [ ] No exemplo em que o 30 ficou no cliente e o 10 voltou, a abertura do 10 fecha e o 30 abre dívida no Saldo, no representante e no cliente, com prazo de 90 dias contado deste fechamento.
- [ ] O 10 entra na Entrada no pátio para inspeção, sem Stage de troca.
- [ ] O prazo é o Prazo de devolução, não a Data limite de uso.
- [ ] Dois containers que ficaram no mesmo cliente geram duas dívidas, cada uma com o próprio prazo.
- [ ] Informar o identificador da própria linha não é Troca: é Retornou no caminhão.
