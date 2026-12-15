# IBC — Contrato da lista de entradas no pátio

Origem: review do PR 561. O `POST /api/ibc/{id}/entrada-patio/checklist` já tem `RouteContract`. O `GET /api/ibc/entradas-patio` passou a devolver a escolha do card e continua sem contrato. A lista em si já existia sem contrato; esta correção documenta o comportamento atual, inclusive os campos novos.

## Problem Statement

Quem lê o Swagger não vê `escolha`, `sugestaoChecklistModeloId` nem `opcoesChecklist` na fila de **Entrada no pátio**. O card depende desses campos.

## Solution

O `GET /api/ibc/entradas-patio` ganha `RouteContract` no mesmo módulo dos contratos de checklist de entrada. O JSON documentado é o que a rota já responde. Nenhum campo muda de significado.

## User Stories

1. Como quem implementa o card, quero o contrato da lista com a escolha e as opções, para o Swagger bater com o que a fila devolve.
2. Como quem lê o contrato, quero ver que `opcoesChecklist` vem em todo item, para não tratar lista vazia como regra de `nenhuma`.

## Implementation Decisions

- O contrato entra em `backend/src/features/ibc/contracts/entradaPatioChecklist.contracts.ts` e segue registrado em `backend/src/docs/paths/ibc.paths.ts`.
- `200`: array. Cada item tem `id`, `ibcId`, `identificador`, `origem`, `abertoEm` (date-time), `motivoInaptidao` (nullable), `checklists` (`checklistModeloId`, `nome`, `inspecionada`), `escolha` (`vincular`, `substituir` ou `nenhuma`), `sugestaoChecklistModeloId` (uuid ou null) e `opcoesChecklist` (`checklistModeloId`, `nome`).
- `opcoesChecklist` é calculado para todo item. Com `escolha` `nenhuma` o array pode vir preenchido com os checklists de entrada ainda não vinculados. O card não mostra o seletor nesse caso. Esta correção não esvazia o array.
- `401` não autenticado. `403` papel que não opera a entrada (`IBC_ENTRADA_FORBIDDEN`). `500` erro interno.
- A rota continua em `writeAuth` e o caso de uso continua exigindo ADMIN ou ALMOX. O contrato descreve isso. Não alarga nem restringe papel.
- A resposta continua sendo a fila que o caso de uso já monta. Sem migration e sem campo novo.

## Testing Decisions

O contrato é metadata. Não cria teste de SQL nem de tela. Se a feature já compara contratos com o schema, o `GET` entra nessa checagem. Caso não exista essa checagem, o Zod do `200` espelha `EntradaPatioFilaItem` serializado.

## Out of Scope

- Documentar as outras rotas de entrada que já estavam sem contrato (abrir, concluir, cargas aguardando).
- Omitir `opcoesChecklist` quando a escolha é `nenhuma`.
- Mudar o seletor, a linha **Pendente** ou o comando de vínculo.
