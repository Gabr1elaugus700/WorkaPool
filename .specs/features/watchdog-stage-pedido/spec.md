# Watchdog: stage do pedido

> Epic: [#507](https://github.com/Gabr1elaugus700/WorkaPool/issues/507). Filhas: [#508](https://github.com/Gabr1elaugus700/WorkaPool/issues/508), [#509](https://github.com/Gabr1elaugus700/WorkaPool/issues/509), [#510](https://github.com/Gabr1elaugus700/WorkaPool/issues/510), [#511](https://github.com/Gabr1elaugus700/WorkaPool/issues/511).

## Problem Statement

O vendedor abre o pedido no Sapiens (`sitped` deixa de ser 1, na operação o código aberto é 4), altera quantidade ou dados comerciais, e fecha de novo no instante em que a logística fecha a carga. O watchdog só lê pedido com `sitped = 1`. Enquanto o pedido está aberto, o ciclo não vê o peso novo. O `usu_codcar` e o `usu_poscar` continuam no ERP, então o pedido reaparece na posição antiga com o peso novo, sem passar pela regra de capacidade.

O ciclo já roda a cada 2 minutos e só grava `historico_peso_pedidos` quando o peso confirmado muda. Esta fatia usa o mesmo critério de gravação para o stage.

## Goals

- [ ] Pedido alocado com `sitped` diferente de 1 fica fora da mesa e pesa zero.
- [ ] Mais de 4 horas nesse estado, ou peso ao vivo maior que o confirmado, zera `usu_codcar` e `usu_poscar`.
- [ ] Na volta a `sitped = 1`, a posição depende do peso e de ter entrado outro pedido na carga.
- [ ] O fechamento aplica a mesma regra antes da foto. O ciclo cobre carga ABERTA e SOLICITADA.

## Out of Scope

| Feature | Reason |
| --- | --- |
| Log de eventos do watchdog | Próxima etapa. Esta fatia só persiste o estado do stage necessário para as regras. |
| Resumo item a item | O total do pedido distingue data e pagamento de mudança de peso. Troca de itens com o mesmo quilo fica para outra fatia. |
| Catálogo de códigos `sitped` | Qualquer valor diferente de 1 entra no stage. Não há tela de de-para. |
| Parâmetro editável das 4 horas | O limite é fixo: mais de 4 horas. |
| Mudar o cron de 2 minutos | O agendamento atual permanece. |
| Limpar histórico de peso já gravado | Registros antigos ficam como estão. |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| `sitped = 1` confirma o pedido na carga. Qualquer outro `sitped` é stage. | Stage para todo `sitped` diferente de 1, inclusive 4 e 5. | O vendedor descreveu 4 como aberto. `sitped = 5` neste repositório é pedido perdido. Perder o vínculo da carga nesse caso é o efeito certo. Bloqueio de mesa continua `pedblo`. | y |
| Limite de tempo | Zera o vínculo quando o tempo acumulado em stage é maior que 4 horas. Exatas 4 horas ainda permanecem em stage. | A frase foi "passou mais de quatro horas". | y |
| Peso comparado | Total agregado `quantidade * peso bruto`, decimal exato, sem arredondar. | Já é o contrato do histórico de peso. | y |
| Peso diferente na volta | Total maior ou menor, se ainda cabe, vai para a última posição. Total igual pode voltar à posição guardada. | Data e pagamento não mudam o total. Mudança de quantidade muda. | y |
| "Outro pedido entrou" | Um `numPed` com `sitped = 1` na mesma carga que não estava no conjunto gravado no início do stage. | É o que fura a fila de quem ficou em stage com peso zero. | y |
| Leitura do stage | Por `usu_codcar`, sem filtro de `sitped` e sem filtro de transportadora 26. | Transportadora ou outro `sitped` não podem esconder o pedido do relógio. | y |
| Gravação | Uma linha de stage na entrada. Tick com o mesmo `sitped` e o mesmo peso observado não insere linha. | Igual ao histórico de peso, que não grava a cada 2 minutos. | y |
| Relógio | `stageStartedAt` mais `openAccumulatedMs`. Um tick em `sitped = 1` soma o tempo e pausa. Dois ticks seguidos em `sitped = 1` zeram a conta. | Um fechar e abrir curto não devolve as 4 horas. | y |
| Fechamento com pedido ainda em stage | Zera `usu_codcar` e `usu_poscar` e não coloca o pedido na foto. | Carga fechada não pode guardar vínculo latente. | y |
| Falha do Sapiens | Não altera `usu_codcar` nem `usu_poscar` da carga cuja leitura falhou. | Sumiço de leitura não é pedido aberto. | y |
| Log consultável | Fora desta fatia. | Pedido explícito: logs na próxima etapa. | y |

**Open questions:** none.

---

## User Stories

### P1: Pedido em stage sai da mesa ⭐ MVP

**User Story**: Como logística, quero que o pedido aberto no ERP suma da carga e não ocupe peso, para que o vendedor não reserve espaço com um pedido não confirmado.

**Why P1**: Sem isso o stage não existe para quem monta a carga.

**Acceptance Criteria**:

1. WHILE um pedido tem `usu_codcar` de uma carga ABERTA ou SOLICITADA e `sitped` diferente de 1, a listagem da carga e a lista de pedidos soltos SHALL omitir esse pedido.
2. WHILE o pedido está em stage, o peso ocupado da carga SHALL excluir o peso desse pedido.
3. WHEN alguém aloca um pedido cujo `sitped` atual é diferente de 1 THEN o sistema SHALL responder 409 com código `CARGO_PEDIDO_NAO_CONFIRMADO`.
4. WHEN a alocação é recusada por `sitped` diferente de 1 THEN o sistema SHALL manter `usu_codcar` e `usu_poscar` como estavam.

**Independent Test**: Pedido com `usu_codcar` preenchido e `sitped = 4` não aparece na carga nem nos soltos, e a soma de peso da carga não inclui o total dele. `PUT` de alocação nesse pedido retorna 409 e o ERP permanece igual.

---

### P1: O ciclo só grava quando o estado muda ⭐ MVP

**User Story**: Como operação, quero o stage registrado uma vez, para que o relógio de 4 horas não seja reiniciado a cada ciclo de 2 minutos.

**Why P1**: Se cada tick gravar uma linha nova, o último registro nunca envelhece e a regra de 4 horas não dispara.

**Acceptance Criteria**:

1. WHEN o ciclo observa pela primeira vez um pedido alocado com `sitped` diferente de 1 THEN o sistema SHALL gravar `stageStartedAt`, o peso total observado, o `usu_poscar` atual e o conjunto de `numPed` com `sitped = 1` naquela carga.
2. WHEN um tick seguinte observa o mesmo `sitped` e o mesmo peso total THEN o sistema SHALL não inserir outra linha de stage nem outra linha em `historico_peso_pedidos`.
3. The sistema SHALL manter em `historico_peso_pedidos` apenas o último total gravado com `sitped = 1`.

**Independent Test**: Dois ticks com `sitped = 4` e o mesmo total deixam uma única linha de stage e não mudam o último peso confirmado.

---

### P1: Tempo aberto ou peso maior tira o pedido da carga ⭐ MVP

**User Story**: Como logística, quero que o pedido aberto perca o vínculo quando passa de 4 horas ou quando o peso cresce ainda aberto, para que o vendedor não segure a vaga.

**Why P1**: É a trava contra deixar o pedido aberto de propósito.

**Acceptance Criteria**:

1. WHEN a primeira observação de stage tem peso total maior que o último peso confirmado THEN o sistema SHALL gravar `usu_codcar = 0` e `usu_poscar = 0`.
2. WHEN um tick seguinte, ainda com `sitped` diferente de 1, lê peso total maior que o peso gravado na entrada do stage THEN o sistema SHALL gravar `usu_codcar = 0` e `usu_poscar = 0`.
3. WHEN o tempo acumulado em stage nesse vínculo passa de 4 horas THEN o sistema SHALL gravar `usu_codcar = 0` e `usu_poscar = 0`.
4. WHEN o pedido volta a `sitped = 1` THEN o sistema SHALL somar o tempo decorrido do stage em `openAccumulatedMs` e pausar `stageStartedAt`.
5. WHEN dois ticks seguidos observam `sitped = 1` THEN o sistema SHALL zerar `openAccumulatedMs`.
6. WHEN o vínculo é zerado por tempo ou por peso THEN o sistema SHALL não gravar o peso aberto como peso confirmado.

**Independent Test**: Pedido em `sitped = 4` com peso maior que o confirmado sai no primeiro tick. Outro, com peso estável, sai só depois de mais de 4 horas acumuladas. Fechar e abrir de novo antes de dois ticks confirmados não zera a conta.

---

### P1: Volta para sitped 1 recalcula a posição ⭐ MVP

**User Story**: Como logística, quero o pedido de volta na mesma carga só quando o peso confirmado ainda cabe, e na posição antiga só se nada mudou na fila.

**Why P1**: É o que separa correção de data e pagamento de quem altera o caminhão ou fura a fila.

**Acceptance Criteria**:

1. WHEN o pedido volta a `sitped = 1` com o mesmo total confirmado, o peso cabe, e nenhum `numPed` novo com `sitped = 1` entrou na carga desde o início do stage THEN o sistema SHALL gravar o `usu_poscar` guardado.
2. WHEN o pedido volta a `sitped = 1` com o mesmo total, o peso cabe, e entrou `numPed` novo com `sitped = 1` THEN o sistema SHALL colocar o pedido na última posição da carga.
3. WHEN o pedido volta a `sitped = 1` com total diferente e o peso cabe THEN o sistema SHALL colocar o pedido na última posição e gravar esse total como peso confirmado.
4. WHEN o pedido volta a `sitped = 1` e o peso não cabe THEN o sistema SHALL gravar `usu_codcar = 0` e `usu_poscar = 0`.
5. WHEN o pedido sai porque o peso não cabe THEN o sistema SHALL não gravar esse total como peso confirmado.

**Independent Test**: Três retornos com `sitped = 1`: mesmo peso e mesma fila restauram a posição; mesmo peso com pedido novo vai ao fim; peso que estoura zera o vínculo e o histórico confirmado permanece o anterior.

---

### P1: Fechamento e carga solicitada usam a mesma regra ⭐ MVP

**User Story**: Como logística, quero a mesma decisão no fechamento e na carga solicitada, para que o pedido não volte para dentro da foto no mesmo gesto em que é fechado no ERP.

**Why P1**: O ciclo de 2 minutos não roda entre o fechar do pedido e o fechar da carga.

**Acceptance Criteria**:

1. WHEN o ciclo do watchdog roda THEN o sistema SHALL avaliar cargas ABERTA e SOLICITADA.
2. WHEN o fechamento da carga começa THEN o sistema SHALL aplicar as regras de stage, de peso e de posição antes de gravar a foto.
3. WHEN o fechamento encontra pedido daquela carga com `sitped` diferente de 1 THEN o sistema SHALL gravar `usu_codcar = 0` e `usu_poscar = 0`.
4. WHEN a foto da carga fechada é gravada THEN o sistema SHALL omitir pedido que estava em stage nesse fechamento.
5. IF a leitura do Sapiens de uma carga falha THEN o sistema SHALL não alterar `usu_codcar` nem `usu_poscar` dos pedidos dessa carga.
6. IF um tick começa com o tick anterior ainda em execução THEN o sistema SHALL ignorar o tick novo.
7. WHEN `usu_codcar` já é 0 THEN o sistema SHALL não executar outro update de limpeza para esse pedido.

**Independent Test**: Carga SOLICITADA com pedido em `sitped = 4` há mais de 4 horas perde o vínculo no ciclo. Fechar a carga com esse pedido ainda em stage gera foto sem ele e com `usu_codcar = 0`. Leitura do Sapiens com erro não chama o update.

---

## Edge Cases

- IF o peso ao vivo do pedido em stage é igual ao confirmado THEN o sistema SHALL manter o stage até passar de 4 horas ou até voltar a `sitped = 1`.
- IF o peso ao vivo desce durante o stage THEN o sistema SHALL manter o stage e SHALL não atualizar o peso confirmado.
- WHEN o tempo acumulado é exatamente 4 horas THEN o sistema SHALL manter o vínculo.
- WHEN a carga está FECHADA, CANCELADA ou ENTREGUE THEN o ciclo SHALL não avaliar o stage dela.
- The comparação de peso SHALL usar o total decimal exato, sem arredondar.

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| --- | --- | --- | --- |
| WDOG-01 | P1: Pedido em stage sai da mesa | Specify | Pending |
| WDOG-02 | P1: Pedido em stage sai da mesa | Specify | Pending |
| WDOG-03 | P1: Pedido em stage sai da mesa | Specify | Pending |
| WDOG-04 | P1: Pedido em stage sai da mesa | Specify | Pending |
| WDOG-05 | P1: O ciclo só grava quando o estado muda | Specify | Pending |
| WDOG-06 | P1: O ciclo só grava quando o estado muda | Specify | Pending |
| WDOG-07 | P1: O ciclo só grava quando o estado muda | Specify | Pending |
| WDOG-08 | P1: Tempo aberto ou peso maior tira o pedido da carga | Specify | Pending |
| WDOG-09 | P1: Tempo aberto ou peso maior tira o pedido da carga | Specify | Pending |
| WDOG-10 | P1: Tempo aberto ou peso maior tira o pedido da carga | Specify | Pending |
| WDOG-11 | P1: Tempo aberto ou peso maior tira o pedido da carga | Specify | Pending |
| WDOG-12 | P1: Tempo aberto ou peso maior tira o pedido da carga | Specify | Pending |
| WDOG-13 | P1: Tempo aberto ou peso maior tira o pedido da carga | Specify | Pending |
| WDOG-14 | P1: Volta para sitped 1 recalcula a posição | Specify | Pending |
| WDOG-15 | P1: Volta para sitped 1 recalcula a posição | Specify | Pending |
| WDOG-16 | P1: Volta para sitped 1 recalcula a posição | Specify | Pending |
| WDOG-17 | P1: Volta para sitped 1 recalcula a posição | Specify | Pending |
| WDOG-18 | P1: Volta para sitped 1 recalcula a posição | Specify | Pending |
| WDOG-19 | P1: Fechamento e carga solicitada usam a mesma regra | Specify | Pending |
| WDOG-20 | P1: Fechamento e carga solicitada usam a mesma regra | Specify | Pending |
| WDOG-21 | P1: Fechamento e carga solicitada usam a mesma regra | Specify | Pending |
| WDOG-22 | P1: Fechamento e carga solicitada usam a mesma regra | Specify | Pending |
| WDOG-23 | P1: Fechamento e carga solicitada usam a mesma regra | Specify | Pending |
| WDOG-24 | P1: Fechamento e carga solicitada usam a mesma regra | Specify | Pending |
| WDOG-25 | P1: Fechamento e carga solicitada usam a mesma regra | Specify | Pending |

**Coverage:** 25 total, 0 mapped to tasks, 25 unmapped.

---

## Success Criteria

- [ ] Pedido em `sitped` diferente de 1 não aparece na carga e não entra no peso ocupado.
- [ ] Peso maior ainda aberto, ou mais de 4 horas acumuladas em stage, zera `usu_codcar` e `usu_poscar`.
- [ ] Dois ticks iguais não criam linha nova.
- [ ] Volta com o mesmo peso e a mesma fila restaura a posição. Volta com peso diferente e que cabe vai para o fim. Volta que não cabe sai da carga.
- [ ] Fechamento não fotografa pedido que ainda está em stage e aplica a regra antes da foto.
- [ ] Falha de leitura do Sapiens não limpa vínculo.
