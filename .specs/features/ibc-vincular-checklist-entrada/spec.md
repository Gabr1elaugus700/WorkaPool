# IBC — Vincular checklist de entrada na fila

Base: entendimento do grill em `epic/31-modulo-ibc`. Vocabulário: `CONTEXT.md` do IBC. ADR considerado: Chegaram a mais nasce como card anônimo e só vira IBC no cadastro da Entrada no pátio.

## Problem Statement

Na **Entrada no pátio**, o operador precisa inspecionar o container para concluir a entrada. Se o IBC não tem **checklist de entrada**, não há o que inspecionar e a entrada não conclui. O card manda vincular no cadastro, mas a Gestão de IBC não lista quem está nessa fila. O container fica parado.

## Solution

No card do container identificado, quando ele não tem **checklist de entrada**, o operador escolhe um **Checklist de IBC** que já existe, ativo, com momento **Entrada no pátio**, e confirma. O **Vínculo de checklist** grava no IBC e vale na próxima entrada. Enquanto esta entrada não tiver inspeção desse checklist, o mesmo card substitui a escolha, mesmo depois de sair e voltar. Quem já chegou com checklist de entrada só inspeciona e conclui, como hoje.

## User Stories

1. Como ALMOX, quero ver no card da **Entrada no pátio** um seletor quando o container não tem **checklist de entrada**, para vincular sem sair da fila.
2. Como ALMOX, quero que o seletor liste só **Checklist de IBC** ativo com momento **Entrada no pátio** ainda não vinculado, para não escolher avulso, outro momento ou **Vistoria**.
3. Como ALMOX, quero que um checklist avulso já vinculado no container não conte como **checklist de entrada**, para o seletor aparecer mesmo assim.
4. Como ALMOX, quero que o vínculo avulso ou de outro momento permaneça no container, para a fila não apagar checklist que não é de entrada.
5. Como ALMOX, quero que o seletor não apareça quando o container já tem um ou mais **checklists de entrada** vindos de antes desta entrada, para esta fila não virar cadastro de checklist.
6. Como ALMOX, quero inspecionar cada **checklist de entrada** que o container já tinha, para concluir com a mesma regra de hoje.
7. Como ALMOX, quero o padrão do produto já marcado quando existe exatamente um padrão elegível, para confirmar o checklist usual daquele produto.
8. Como ALMOX, quero a lista em branco quando o produto tem vários padrões elegíveis, para eu escolher qual vale neste container.
9. Como ALMOX, quero a lista em branco quando o produto não tem padrão elegível, para eu escolher na lista inteira.
10. Como ALMOX, quero que um padrão inativo, ou sem momento **Entrada no pátio**, não venha marcado, para a sugestão só oferecer checklist que a entrada aceita.
11. Como ALMOX, quero que **Container universal** e container sem produto sigam a mesma sugestão, para a ausência de um único padrão deixar a lista em branco.
12. Como ALMOX, quero que nada grave antes do clique em Vincular, para um padrão marcado por engano não grudar no container.
13. Como ALMOX, quero o vínculo gravado no IBC, para a próxima **Entrada no pátio** já encontrar o checklist.
14. Como ALMOX, quero vincular um container por vez, para uma carga com grupos diferentes não receber o checklist do vizinho.
15. Como ALMOX, quero vincular só um **checklist de entrada** por este card, para a fila não acumular vários.
16. Como ALMOX, quero substituir o checklist escolhido enquanto esta entrada não tem inspeção dele, para corrigir um clique errado.
17. Como ALMOX, quero substituir mesmo depois de sair e voltar ao card, para o almoço não cristalizar o checklist errado.
18. Como ALMOX, quero que o checklist errado saia do IBC na substituição, para a próxima entrada não herdar os dois.
19. Como ALMOX, quero ver, ao voltar, o checklist que está vinculado agora, para a lista não voltar sozinha ao padrão do produto.
20. Como ALMOX, quero que a substituição continue disponível depois da primeira troca, até a inspeção ser gravada, para eu acertar a escolha em mais de um passo.
21. Como ALMOX, quero que uma inspeção antiga, de outra entrada ou de checklist que não é de entrada, não trave a substituição, para só a inspeção desta entrada deste checklist conte.
22. Como ALMOX, quero que, gravada a inspeção desta entrada, o card não substitua mais, para o checklist inspecionado permanecer.
23. Como ALMOX, quero corrigir esse checklist no cadastro quando o container voltar ao pátio, para a Gestão de IBC ser o lugar da manutenção depois da entrada.
24. Como ALMOX, quero o checklist recém-vinculado como pendente no card, para usar o Inspecionar que já existe.
25. Como ALMOX, quero Concluir entrada liberado só quando cada **checklist de entrada** tiver inspeção desta entrada, para a regra de conclusão não afrouxar.
26. Como ALMOX, quero o mesmo seletor num IBC recém-cadastrado no **Stage de troca** ou em **Chegaram a mais**, para container novo sem checklist de entrada não travar a fila.
27. Como ALMOX, quero o card anônimo, ainda sem IBC, só com o cadastro, para não vincular checklist num container que ainda não existe.
28. Como ALMOX, quero um aviso quando não existe **Checklist de IBC** ativo com momento **Entrada no pátio**, para eu cadastrar o checklist na gestão de checklists.
29. Como ADMIN, quero vincular e substituir com o mesmo poder do ALMOX, para operar a fila no lugar dele.
30. Como LOGISTICA ou GERENTE_DPTO, quero ver a fila sem o seletor, para leitura não gravar vínculo.
31. Como ALMOX, quero a aptidão do IBC igual antes e depois de vincular ou substituir, para o vínculo não parecer inspeção.
32. Como ALMOX, quero a Gestão de IBC continuando sem quem está em **Entrada no pátio**, para o pool não misturar com a fila.
33. Como ALMOX, quero que **Vistoria** da ordem de serviço não apareça no seletor, para os dois checklists não se misturarem.
34. Como ALMOX, quero a substituição recusada se o único **checklist de entrada** foi vinculado antes desta entrada abrir, para o card não reescrever o cadastro antigo.
35. Como ALMOX, quero a operação recusada se o container já tem mais de um **checklist de entrada**, para esta fila não escolher qual dos antigos sai.

## Implementation Decisions

- A regra mora no caso de uso da **Entrada no pátio**, não no filtro da Gestão de IBC e não no POST de vínculo do cadastro. O cadastro continua vinculando e desvinculando qualquer **Checklist de IBC** ativo quando o container está no pool. Esta fila não passa a usar essa tela.
- **Checklist de entrada** é vínculo ativo cujo **Checklist de IBC** inclui o momento **Entrada no pátio**. Avulso e outro momento não contam. **Vistoria** não entra.
- Cada item da fila de entradas pendentes ganha a escolha do card: `vincular`, `substituir` ou `nenhuma`, e a sugestão de checklist (`sugestaoChecklistModeloId` ou vazio).
  - `vincular`: nenhum **checklist de entrada**.
  - `substituir`: exatamente um **checklist de entrada**, vinculado nesta entrada (vínculo em ou depois da abertura) e sem inspeção desta entrada para esse checklist.
  - `nenhuma`: já havia **checklist de entrada** antes da abertura, já existe inspeção desta entrada, ou há mais de um.
- A sugestão só vem preenchida em `vincular`, e só quando exatamente um padrão do produto do IBC está entre os checklists ativos com momento **Entrada no pátio** ainda não vinculados. Vários, nenhum, padrão inativo ou padrão sem esse momento: sugestão vazia. Em `substituir`, a sugestão fica vazia; o card mostra o checklist vinculado agora.
- As opções do seletor são os **Checklist de IBC** ativos com momento **Entrada no pátio** que ainda não estão no IBC. Em `substituir`, o vinculado agora aparece selecionado e as outras opções são o restante dessa lista.
- Um único comando define o **checklist de entrada** desta entrada pendente: cria o vínculo quando a escolha é `vincular`; quando é `substituir`, apaga o vínculo atual e cria o novo. O novo guarda autor e data de agora. A `situacao` do vínculo continua **Entrada no pátio**. Não há histórico do vínculo removido.
- Enviar de novo o checklist que já está vinculado, em `substituir`, mantém o vínculo.
- Sem entrada pendente, o comando recusa. Card anônimo não tem IBC e não chama o comando.
- Recusas, nesta ordem: papel que não é ADMIN nem ALMOX; corpo inválido; IBC ausente, baixado ou sem entrada pendente; checklist inexistente, inativo, de **Vistoria** ou sem momento **Entrada no pátio**; escolha `nenhuma` (já havia checklist de antes, já inspecionado nesta entrada, ou mais de um); duplicata do mesmo vínculo fora do caso de manter o atual.
- Vincular e substituir não recalculam aptidão e não gravam inspeção.
- O card, com `vincular` ou `substituir`, mostra o seletor no lugar do texto que manda ir ao cadastro. Com `nenhuma`, mostra os checklists e o estado inspecionado ou pendente, como hoje. Inspecionar e Concluir entrada continuam as ações que já existem. Vincular não abre a inspeção sozinho.
- Concluir entrada não muda: exige inspeção desta entrada para cada **checklist de entrada**; vínculo de outro momento não bloqueia.
- Sem opção elegível no catálogo, a escolha ainda é `vincular` e o card aponta para o cadastro de checklists. O comando não é enviado.
- Não há migration. O vínculo que já existe é a persistência.

## Testing Decisions

A costura é uma só: o caso de uso da **Entrada no pátio** que expõe a escolha do card e o comando de definir o checklist. Teste de comportamento externo, com repositório falso, no mesmo estilo dos casos de uso de concluir a entrada e de vincular checklist. O teste não atravessa SQL, fila de tela nem o POST do cadastro.

Um bom teste olha a escolha (`vincular`, `substituir`, `nenhuma`), a sugestão e o que ficou vinculado no IBC. Não olha ordem interna de funções.

Cobrir: zero checklist de entrada; avulso ignorado e preservado; exatamente um padrão elegível; vários padrões; padrão inativo ou sem o momento; vínculo anterior à abertura; vínculo desta entrada sem inspeção; segunda substituição; inspeção desta entrada bloqueando; inspeção de outra entrada ou de outro checklist sem bloquear; mais de um **checklist de entrada**; comando sem entrada pendente; checklist sem o momento; papel sem permissão; aptidão intacta; repetir o checklist já vinculado.

O card só merece teste de vista: com `vincular` ou `substituir` mostra o seletor e chama o comando no confirmar; com `nenhuma` não mostra; card anônimo não mostra. A regra não mora nesse teste.

## Out of Scope

- Listar custódia **Entrada no pátio** na Gestão de IBC.
- Criar ou editar **Checklist de IBC**, momentos ou padrão de produto nesta fila.
- Copiar o padrão para o IBC no cadastro, no lote, na conversão ou na mudança de produto.
- Vincular o mesmo checklist em todos os containers da carga.
- Abrir a inspeção automaticamente depois de vincular.
- Desvincular ou substituir depois que a inspeção desta entrada foi gravada.
- Mudar o POST e o DELETE de vínculo do cadastro, inclusive a regra atual que apaga vínculo mesmo com inspeção gravada.
- Mudar quem conclui a entrada, o que a conclusão exige, ou **Cancelar inspeção e entrada**.
- Cadastro do card anônimo de **Stage de troca** ou **Chegaram a mais**.
- Cobrar momento **Saída de viagem**, **Cadastro** ou **Conversão**.
- **Vistoria** da ordem de serviço.

## Further Notes

Substituir o checklist neste card não é **Troca de IBC**. **Troca de IBC** continua sendo o container que fica no cliente e o que volta no lugar.

O termo **Checklist de entrada** já está no `CONTEXT.md` do IBC.
