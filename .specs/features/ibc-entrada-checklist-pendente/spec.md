# IBC — Checklist pendente ao lado do seletor

Origem: review do PR 561, história 24 de `.specs/features/ibc-vincular-checklist-entrada/spec.md` e o aceite do WOR-107. A escolha `vincular` / `substituir` / `nenhuma` não muda.

## Problem Statement

Depois que o card da **Entrada no pátio** grava o **checklist de entrada**, a escolha passa a `substituir` até a inspeção desta entrada. Nesse estado o card mostra só o seletor. A linha **Pendente** some, e o operador não vê o checklist que o **Inspecionar** já existente vai abrir.

## Solution

Com `substituir`, o card mostra o seletor e a linha do checklist vinculado, marcada **Pendente**. O botão **Inspecionar** continua o que já existe. Vincular não abre a inspeção.

## User Stories

1. Como ALMOX, quero o checklist recém-vinculado como **Pendente** no card, para usar o **Inspecionar** que já existe.
2. Como ALMOX, quero o seletor junto dessa linha enquanto a substituição ainda vale, para corrigir a escolha sem perder o estado da inspeção.
3. Como ALMOX, quero que, sem checklist de entrada, o card continue só com o seletor, para não mostrar pendência de um vínculo que ainda não existe.

## Implementation Decisions

- `vincular` e catálogo vazio: o card segue como hoje. Seletor, ou o aviso que aponta para o cadastro de checklists. Sem linha **Pendente**.
- `substituir`: seletor e, no mesmo card, a lista dos **checklists de entrada** com **Pendente** ou **Inspecionado**. Nesta escolha o checklist desta entrada ainda não tem inspeção, então a linha dele é **Pendente**.
- `nenhuma`: só a lista, como hoje. Sem seletor.
- **Inspecionar** e **Concluir entrada** permanecem as ações que já existem. O vínculo não abre a inspeção e não muda a aptidão.
- A sugestão, as opções e o comando de vincular ou substituir não mudam.

## Testing Decisions

Teste de vista do card. Com `substituir`, o seletor e a linha **Pendente** aparecem juntos, e **Inspecionar** continua no card. Com `vincular` e sem checklist, a linha **Pendente** não aparece. Com `nenhuma`, o seletor não aparece. A regra da escolha não mora nesse teste.

## Out of Scope

- Trocar o `<select>` nativo pelo select compartilhado.
- Esvaziar `opcoesChecklist` quando a escolha é `nenhuma`.
- Mudar quem vincula, o que a conclusão exige, ou o POST e o DELETE de vínculo do cadastro.
