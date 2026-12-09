# 03 — Desfazer Ficou, Troca, Chegaram a mais, saldo e aviso

**What to build:** A mesma reabertura passa a desfazer uma viagem fechada com Ficou, Troca ou Chegaram a mais. Quem ficou ou saiu em troca volta para Em viagem, sem venda, sem prazo e sem vínculo da troca. Quem voltou identificado volta para o cliente com a abertura aberta. O Stage de troca ainda sem cadastro some. Dívida, crédito de retorno e crédito de container deste fechamento somem, assim como o aviso ao representante. A viagem pode ser fechada de novo com as marcas corrigidas. Entrada já concluída, stage já cadastrado, custódia que não bate com o fechamento ou saldo posterior recusam a reabertura inteira.

**Blocked by:** 01 — Reabrir viagem só com Retornou

**Status:** done

- [x] Ficou como Venda volta a Em viagem, sem motivo de baixa e sem a data daquele fechamento.
- [x] Ficou como Empréstimo e o container que saiu numa Troca voltam a Em viagem, sem Prazo de devolução e sem o vínculo da troca gravado nesse fechamento.
- [x] O container identificado que voltou numa Troca realizada, e o Chegaram a mais que era uma Abertura, voltam à Custódia no Cliente com a alocação aberta de novo.
- [x] Chegaram a mais que era Venda volta a ser Venda no cliente. A data original da baixa não é restaurada.
- [x] O container de troca que já estava no pátio volta ao Pátio, inapto Aguardando inspeção, salvo Data limite de uso vigente.
- [x] Stages de troca desta viagem que ainda não foram cadastrados são apagados. Dívidas, créditos de retorno e créditos de container deste fechamento são apagados. O aviso ao representante desta expedição é apagado, e o evento de viagem fechada que ainda não foi publicado também.
- [x] Entrada deste fechamento já concluída, stage já cadastrado, custódia diferente da que o fechamento deixou, ou movimento de saldo posterior recusam a reabertura e não gravam nada.
- [x] As marcas e as linhas de Chegaram a mais permanecem, e um novo Fechar viagem da mesma carga é aceito.
