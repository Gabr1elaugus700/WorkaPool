# ADR 0001 — Produtos & Mix do cliente: árvore por Grupo → Derivação

- **Status:** Accepted (grilling concluído — 2026-12-11)
- **Contexto feature:** `overviewCustomer` (aba Produtos & Mix) + `grppro` (fonte do grupo)
- **Decisores:** Gabriel (domínio) + Claude (grilling/domain-modeling)

> Documento **vivo** desta sessão: registra os contratos e alterações da refatoração.
> `Status: Accepted` — todos os contratos abaixo estão travados. Mudança posterior gera novo ADR ou revisão deste.

## Contexto

A aba **Produtos & Mix** lista hoje ~147 itens em tabela **plana**, com grain real
`(codcli, codpro, cplipv)` — cada `codpro` (e cada texto `cplipv`) vira uma linha. Fonte:
[`OverviewCustomerPurchasedProductsSeniorQuery.ts`](../../sync/OverviewCustomerPurchasedProductsSeniorQuery.ts).
O vendedor não quer ler 30 codpros de um mesmo grupo: internamente os codpros são tratados de
outras formas, mas a leitura comercial é **por grupo** e, dentro do grupo, **por embalagem (derivação)**.

## Decisão

1. **Substituir** a tabela plana da aba Produtos & Mix por uma **árvore de 2 níveis de exibição**:
   - **Nível 1 — Grupo** (`CODGRP` + `DESGRP`): linha-pai com os totais **somados** do grupo.
   - **Nível 2 — Derivação** (ao expandir): cada embalagem, **somando todos os `codpro` do grupo**
     para aquela derivação. O `codpro` é dado interno — **somado e oculto**, nunca listado.
2. **Fonte e chave da derivação:** campo de venda **`e140ipv.codder`**. O `codder` é um **código de
   embalagem global** (mesmo número = mesma embalagem entre produtos: `5` = galão 5 L, `45` = bombona 45 L).
   A linha de derivação agrega por **(`codgrp`, `codder`)** sobre todos os `codpro` do grupo. Sem join `e150der`
   para a identidade. **`codder` é VARCHAR** com identidade exata — `25` ≠ `25C` (o `C` = derivação por filial);
   nunca converter pra número nem cortar sufixo. A linha é rotulada pelo **próprio código** (`Derivação <codder>`),
   sem nome/descrição.
3. **Corte comercial:** mantém `datemi >= 2024-01-01` e as regras de NF faturada já usadas no Mix
   (`sitnfv = 2`, `venfat = 'S'`, `qtdfat > qtddev`, `numped > 0`, regra de volume do `101072`).
4. **Análise 5×5 / GroupQuotes (aba Visão Geral):** **fora de escopo** desta refatoração — permanecem
   como estão, salvo se compartilharem componente; nesse caso a comparação 5×5 pode ser removida junto.
   Refatoração da 5×5 fica para outra sessão.
5. **Documentação:** termos em [`grppro/CONTEXT.md`](../../../grppro/CONTEXT.md); contratos neste ADR.

## Contratos (preencher conforme travam no grilling)

- [x] **Chave de agregação da derivação** = **(`codgrp`, `codder`)**; `codder` é global. *(Q5, 2026-12-11)*
- [x] **Rótulo** da derivação = o próprio `codder` (`Derivação <codder>`), VARCHAR, `25` ≠ `25C`. *(Q6, 2026-12-11)*
- [x] **Métricas agregadas** *(Q7, 2026-12-11)*: Qtd/Volume/Faturamento = **soma** (Volume mantém regra `101072` ÷2);
      Preço médio = **média ponderada por volume**; Margem = **% ponderado pelo faturamento**; Última compra = **MAX**.
      **Mix% = drill-down (B)**: grupo = % do faturamento total do cliente; derivação = % **dentro do seu grupo**.
      Base de período inalterada (corte 2024, NF faturada). *(Para re-agregar grupo a partir das derivações, o
      materializado deve guardar as somas-componente — Σvolume, Σfaturamento, Σ(preuni·volume), Σ(margem·faturamento) —
      não os ponderados já calculados.)*
- [x] **Pipeline** *(Q8, 2026-12-11)*: `codgrp`/`desgrp` via `LEFT JOIN poolbi.dbo.grppro grp ON grp.codpro = ipv.codpro`
      **na própria query Senior** do sync (não via mirror `produto_grupo_map`). **Novo passo noturno** materializa
      agregados por `(codcli, codgrp, codder)`; API/tela leem o snapshot (clique não bate no ERP).
- [x] **Bucket `OUTROS PRODUTOS`** *(Q8.3)*: `codpro` sem match em `grppro` (`grp.codgrp IS NULL`) cai num grupo
      sentinela `OUTROS PRODUTOS`, que expande e mostra suas derivações normalmente. Nunca sumir.
- [x] **UI** *(Q9, 2026-12-11)*: grupos ordenados por **faturamento desc**, **`OUTROS PRODUTOS` sempre por último**;
      derivações por faturamento desc; toggle inicia **tudo recolhido**; busca casa `desgrp`/`codgrp` + `codder`
      (grupos com match **auto-expandem**), **não** casa `codpro`.
- [x] **Shape da API / DTO** + auth *(Q10, 2026-12-11)*:
      - **Endpoint novo e dedicado** `GET /api/overview/customers/:codCli/mix-grupos`, servido do **snapshot**
        (o clique de expandir não bate no ERP). O endpoint atual **por SKU** (`produtos-comprados`) **continua existindo**
        (pode ter outros consumidores); o que muda na UI é só a **tabela plana** virar árvore.
      - **DTO aninhado** (reaproveita os nomes de campo do Mix atual):
        ```jsonc
        {
          "customerCode": number,
          "groups": [
            {
              "groupCode": string,                 // codgrp  (ou "OUTROS")
              "groupName": string,                 // desgrp  (ou "OUTROS PRODUTOS")
              "quantity": number, "volume": number, "revenue": number,
              "averagePrice": number,
              "marginPercentWeightedByRevenue": number,
              "lastPurchaseAt": string,            // ISO date
              "revenueShare": number,              // Mix%: % do faturamento TOTAL do cliente
              "derivacoes": [
                {
                  "derivationCode": string,        // codder (VARCHAR, "25" ≠ "25C")
                  "quantity": number, "volume": number, "revenue": number,
                  "averagePrice": number,
                  "marginPercentWeightedByRevenue": number,
                  "lastPurchaseAt": string,
                  "revenueShareInGroup": number    // Mix%: % DENTRO do grupo (drill-down Q7)
                }
              ]
            }
          ]
        }
        ```
        Os **dois** campos de share (`revenueShare` no grupo vs. `revenueShareInGroup` na derivação) são o Mix% (B)
        codificado no contrato.
      - **Auth:** mesma matriz do Overview — `ADMIN` e `GERENTE_DPTO` qualquer cliente; `VENDAS` só quando
        `codRep = primaryCodRep` do cliente; checado no use-case.
- [x] **"Deixou de comprar"** (mesma aba) **permanece intacta** — feature à parte, fora desta refatoração. *(Q10, 2026-12-11)*

## Consequências

- O snapshot `produtos-comprados` provavelmente ganha `codder` (hoje não traz) → mudança de extract/sync,
  da mesma natureza da que a 5×5 fez para trazer `numped`.
- Passa a existir **duas leituras por `codgrp`** no app (mix por embalagem aqui; negociação 5×5 na Visão
  Geral) — aceito por ora; convergência fica para a refatoração futura da 5×5.

## Alternativas consideradas

- **Manter a lista plana por codpro** — rejeitada: é exatamente a dor (30 codpros por grupo).
- **Árvore de 3 níveis visíveis (grupo → produto → derivação)** — rejeitada: vendedor não quer ver o codpro.
- **Usar `cplipv` como derivação** — rejeitada: texto livre não agrupa de forma estável.
