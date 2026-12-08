# IBC — Momentos de execução do Checklist

Issues: #356 (epic), #357 (enum, migration, API), #358 (Entrada no pátio), #359 (campo "Executar em"). Base: `epic/31-modulo-ibc`.

## Problem Statement

O Checklist de IBC (`ChecklistModelo` com `tipo = IBC`) não diz quando deve ser executado. A Entrada no pátio exige inspeção de todo checklist ativo vinculado, sem distinguir entrada, saída de viagem ou avulso.

## Goals

- [ ] ADMIN/ALMOX configuram zero ou mais momentos em cada checklist IBC pela API e pela tela de Checklists.
- [ ] Sem momento = Avulso: só inspeção manual, nunca exigido na Entrada no pátio.
- [ ] Entrada no pátio lista e exige só checklists vinculados, ativos e com `ENTRADA_PATIO`.
- [ ] Checklists IBC já existentes nascem com `ENTRADA_PATIO`; Vistoria permanece `[]`.
- [ ] `CONTEXT.md` do IBC descreve o momento.

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Cobrar `SAIDA_VIAGEM` na alocação ou na preparação | Issue própria; só configurável |
| Cobrar `CADASTRO` no create ou `CONVERSAO` na conversão | Issue própria; só configurável |
| Vínculo por grupo de container / produto além da cópia do padrão | Fora desta epic |
| Gravar momento em `IbcInspecao` | O momento vive no modelo |
| Tela para cadastrar momentos | Enum fixo |
| Trocar `IbcChecklistSituacao` do vínculo/padrão | Conceito diferente; o cliente não escolhe `situacao` |

---

## Decisions

| Decision | Chosen | Rationale |
| -------- | ------ | --------- |
| Onde mora | `ChecklistModelo.momentos IbcChecklistMomento[]` default `[]` | O mesmo modelo vale para muitos IBCs |
| Quem conta no momento X | Vínculo do IBC + checklist ativo + modelo contém X | A aplicação continua `IbcChecklistVinculo` |
| Enum | `ENTRADA_PATIO`, `SAIDA_VIAGEM`, `CADASTRO`, `CONVERSAO` | Lista fixa do grill |
| Ordem na resposta | Ordem do enum | POST invertido devolve a ordem canônica |
| POST sem `momentos` | Grava `[]` | Momento é opcional |
| PATCH sem `momentos` | Mantém | PATCH com `[]` limpa |
| Valor fora do enum ou repetido | 400 `IBC_CHECKLIST_INVALID_BODY`, checklist inalterado | Mesmo código de corpo inválido do checklist |
| Backfill | `UPDATE` só `tipo = IBC` para `{ENTRADA_PATIO}` | Deploy não muda entradas pendentes |
| Vistoria | Coluna existe, valor `[]`, rotas não devolvem `momentos` | Vistoria não ganha o conceito |
| Leitura na conclusão | Momento lido na hora | Mudança com entrada pendente vale |
| Inspeção na entrada | Drawer aberto pela entrada oferece o mesmo conjunto | Cadastro continua listando todo vínculo ativo, inclusive avulso |
| Cópia do padrão no nascimento | Inalterada (`situacao ENTRADA_PATIO`) | O filtro é no modelo, na leitura e na exigência |

## User Stories

### MOM-01 / MOM-02: Gravar e ler momentos

1. WHEN `POST /api/ibc/checklists` recebe `momentos: ["SAIDA_VIAGEM", "ENTRADA_PATIO"]` THEN a resposta SHALL trazer `momentos: ["ENTRADA_PATIO", "SAIDA_VIAGEM"]`.
2. WHEN o POST omite `momentos` THEN a resposta SHALL trazer `momentos: []`.
3. WHEN o PATCH envia `momentos` THEN o sistema SHALL substituir o conjunto; WHEN omite THEN SHALL manter; WHEN envia `[]` THEN SHALL limpar.
4. IF o valor não pertence ao enum ou está repetido THEN o sistema SHALL responder 400 `IBC_CHECKLIST_INVALID_BODY` e não alterar o checklist.
5. WHEN `GET /api/ibc/checklists` ou `GET /api/ibc/checklists/:id` THEN cada checklist IBC SHALL incluir `momentos`.
6. WHEN a migration roda THEN cada `ChecklistModelo` com `tipo = IBC` SHALL ficar com `[ENTRADA_PATIO]` e cada `VISTORIA` SHALL ficar com `[]`.
7. WHEN uma rota de Vistoria lê ou grava modelo THEN a resposta SHALL omitir `momentos`.

### MOM-03 / MOM-04: Entrada no pátio

1. WHEN `GET /api/ibc/entradas-patio` THEN cada pendência SHALL listar só vínculos cujo modelo está ativo e contém `ENTRADA_PATIO`.
2. WHEN o IBC tem um vínculo de entrada e outro sem esse momento THEN concluir SHALL exigir inspeção desta entrada só do de entrada.
3. IF não há vínculo ativo com `ENTRADA_PATIO` THEN concluir SHALL responder 422 `IBC_ENTRADA_SEM_CHECKLIST`.
4. IF um vínculo não tem `ENTRADA_PATIO` THEN ele SHALL NOT causar 422 `IBC_ENTRADA_INSPECAO_PENDENTE`.
5. WHEN a conclusão calcula aptidão THEN SHALL considerar só as inspeções desta entrada dos checklists de entrada.
6. WHEN o drawer abre a partir da Entrada no pátio THEN SHALL oferecer esse mesmo conjunto; WHEN abre a partir do cadastro THEN SHALL continuar listando todo vínculo ativo.

### MOM-05 / MOM-06: Tela Checklists

1. WHEN o formulário abre THEN SHALL mostrar "Executar em" com os quatro rótulos, todos opcionais: Entrada no pátio, Saída de viagem, Cadastro, Conversão / Mudança de produto.
2. WHEN o operador salva THEN o payload SHALL enviar `momentos` com os marcados, ou `[]` quando nenhum.
3. WHEN edita um checklist THEN os momentos atuais SHALL vir marcados.
4. WHEN a lista renderiza THEN SHALL mostrar uma etiqueta por momento, ou "Avulso" quando vazio.
5. WHEN a tela de checklists explica o vazio THEN SHALL dizer que checklist sem momento é avulso.

## Edge Cases

- Checklist com `ENTRADA_PATIO` e outro momento conta na entrada.
- Checklist inativo com `ENTRADA_PATIO` não conta.
- `IbcChecklistSituacao` no vínculo e no padrão permanece `ENTRADA_PATIO` e não é substituída por este enum.
