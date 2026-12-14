# Spec — Produtos & Mix por Grupo → Derivação

Refatora a aba **Produtos & Mix** da tela do cliente (`/crm/:clienteId`). Decisões travadas em [ADR 0001](../../backend/src/features/overviewCustomer/docs/adr/0001-produtos-mix-por-grupo-e-derivacao.md). Vocabulário: [grppro/CONTEXT.md](../../backend/src/features/grppro/CONTEXT.md) e [overviewCustomer/CONTEXT.md](../../backend/src/features/overviewCustomer/CONTEXT.md). Herda a arquitetura de sync noturno do [PRD do Overview](../prd/overview-customer/PRD.md) e segue o estilo da [spec do relatório pro vendedor](./crm-relatorio-vendedor.md) — aditivo, nada em tempo real.

## Problem Statement

Na aba **Produtos & Mix**, o vendedor encara hoje uma tabela **plana** de ~147 linhas, uma por `codpro` (código de produto). Internamente um mesmo grupo comercial tem dezenas de codpros, então a leitura vira uma lista interminável onde a informação que importa — *quanto este cliente compra de cada **grupo de produto** e de cada **embalagem*** — fica diluída. O vendedor não raciocina por codpro; ele raciocina por grupo (ex.: "ácidos") e, dentro do grupo, por embalagem (galão 5 L, bombona 45 L). A tela não fala a língua dele.

## Solution

Trocar a tabela plana por uma **árvore de 2 níveis de exibição**:

- **Nível 1 — Grupo** (`CODGRP` + `DESGRP`): uma linha-pai por grupo, com os totais **somados** de todos os codpros daquele grupo.
- **Nível 2 — Derivação / embalagem** (ao expandir o grupo): uma linha por embalagem (`codder`), **somando todos os codpros do grupo** para aquela embalagem.

O `codpro` deixa de ser nível de exibição: vira dado interno, **somado e oculto** — nunca mais listado. Codpros sem grupo cadastrado caem num bucket **OUTROS PRODUTOS**, que também expande e mostra suas derivações. Tudo é calculado no **sync noturno** e materializado no snapshot; o clique de expandir **não** bate no ERP.

## User Stories

1. As a vendedor, I want the Produtos & Mix list grouped by **grupo de produto** (código + descrição), so that I read the mix in the same vocabulary I sell in, not as a wall of product codes.
2. As a vendedor, I want each grupo row to show the **totais somados** do grupo (quantidade, volume, faturamento, preço médio, margem, última compra, Mix%), so that I size the group at a glance.
3. As a vendedor, I want to **expand** a grupo with a toggle to reveal its **derivações (embalagens)**, so that I see which packaging the customer actually buys within the group.
4. As a vendedor, I want each derivação line to **somar todos os codpros do grupo** para aquela embalagem, so that the packaging total is complete and not split per product code.
5. As a vendedor, I want the derivação identified by its **próprio código** (`Derivação <codder>`, ex.: `Derivação 5`, `Derivação 25C`), so that I distinguish packagings even when there is no friendly name.
6. As a vendedor, I want `25` and `25C` treated as **embalagens distintas** (o `C` = derivação por filial), so that per-filial packaging is never silently merged with the base one.
7. As a vendedor, I want the `codpro` **nunca listado** na árvore, so that I am not forced to read 30 product codes of one group ever again.
8. As a vendedor, I want **Mix% no nível do grupo** = % do grupo sobre o faturamento **total do cliente**, so that I see how much each group weighs in the whole account.
9. As a vendedor, I want **Mix% no nível da derivação** = % da embalagem **dentro do seu grupo** (drill-down), so that expanding a group re-bases the percentages to that group.
10. As a vendedor, I want **preço médio** as a volume-weighted average and **margem** as a revenue-weighted percent at both levels, so that aggregated prices and margins are honest, not naive averages.
11. As a vendedor, I want **volume** to keep the `101072` half-volume rule (÷2), so that volume matches every other Overview number.
12. As a vendedor, I want **última compra** to be the most recent purchase (MAX) within the grupo/derivação, so that recency is correct after aggregation.
13. As a vendedor, I want grupos ordered by **faturamento desc**, so that the biggest group is on top.
14. As a vendedor, I want derivações within a grupo ordered by **faturamento desc**, so that the dominant packaging is first.
15. As a vendedor, I want the bucket **OUTROS PRODUTOS** (codpros sem grupo cadastrado) **sempre por último** e nunca escondido, so that unmapped revenue is still accounted for and visible.
16. As a vendedor, I want OUTROS PRODUTOS to expand into its derivações like any group, so that I can still inspect unmapped packaging.
17. As a vendedor, I want the tree to start **tudo recolhido**, so that I scan groups first and drill only where I care.
18. As a vendedor, I want a **busca** that matches `desgrp` / `codgrp` and `codder`, **auto-expandindo** os grupos que casam, so that I find a packaging or a group fast.
19. As a vendedor, I want the busca to **não** casar por `codpro`, so that search behaves in the grupo/derivação vocabulary and not by hidden product codes.
20. As a gestor/ADMIN, I want to open any customer's tree with the same aggregation, so that the view is consistent across the portfolio.
21. As a VENDAS user, I want the tree only for customers where I am the primary rep (`codRep = primaryCodRep`), so that no portfolio leaks across reps.
22. As a user, I want every figure labeled as **posição da última sincronização**, so that I do not mistake it for live data.
23. As a user, I want the **"Deixou de comprar"** section in the same tab kept intact, so that nothing validated is removed by this refactor.
24. As a developer, I want the per-SKU snapshot/endpoint (`produtos-comprados`) kept, so that other consumers do not break; the tree is new material, not a replacement of that contract.
25. As the system, I want the grupo→derivação aggregation computed in the **overnight sync** and stored in the snapshot, so that the page reads only Postgres and the tree always agrees with the numbers shown.
26. As a developer, I want the aggregate covered by tests at the Overview seam against a Senior fixture, so that the read model does not drift.

## Implementation Decisions

- **Bounded context:** Overview Customer (`overview_customer` / `/api/overview/...`), fonte do grupo em `grppro`. Sem novo contexto; vertical slice na feature-folder existente.
- **Arquitetura (herdada, inalterada):** novo step nomeado no `OverviewCustomerSyncPipeline` (retry ≤3, publish atômico, retenção do último snapshot bom). Request lê só Postgres. Sem Redis, sem tempo real.
- **Hierarquia de exibição = 2 níveis:** Grupo (`CODGRP`+`DESGRP`) → Derivação (`codder`). `codpro` é dado interno, **somado e oculto**, nunca nível de exibição.
- **Fonte da derivação:** campo de venda **`e140ipv.codder`**. É um código de embalagem **global** (mesmo número = mesma embalagem entre produtos). Chave de agregação da linha de derivação = **(`codgrp`, `codder`)** sobre todos os codpros do grupo. Sem join `e150der` para identidade.
- **`codder` é VARCHAR com identidade exata:** `25` ≠ `25C` (sufixo `C` = por filial); nunca converter para número nem cortar sufixo. Rótulo = o próprio código. **Exceção (codder vazio):** uma linha de venda sem `codder` carrega `derivationCode` vazio; renderizar `Derivação ` sem código parece quebrado, então o front exibe o rótulo amigável `Derivação (sem embalagem)` apenas nesse caso. Todo `codder` não vazio continua exibido verbatim.
- **Origem do grupo (divergência deliberada do step 5×5):** `codgrp`/`desgrp` entram via `LEFT JOIN poolbi.dbo.grppro grp ON grp.codpro = ipv.codpro` **na própria query Senior** do novo step — e **não** pelo mirror `produto_grupo_map` como faz o `ganhos-por-grupo`. Assim o seed já chega com grupo e derivação por linha de venda; o materializer continua puro (seed → snapshot), sem leitor de mirror.
- **Bucket OUTROS PRODUTOS:** linha sem match (`grp.codgrp IS NULL`) cai no grupo sentinela `codgrp = "OUTROS"`, `desgrp = "OUTROS PRODUTOS"`. Mesmas constantes já usadas no `materializeOverviewCustomerWinsByGroup`.
- **Corte comercial (inalterado):** `datemi >= 2024-01-01`, `sitnfv = 2`, `venfat = 'S'`, `qtdfat > qtddev`, `numped > 0`, regra de volume do `101072`.
- **Métricas:** Qtd/Volume/Faturamento = soma; Preço médio = média ponderada por volume (`Σ(preuni·volume) / Σvolume`); Margem = % ponderado por faturamento (`Σ(margem·fat) / Σfat`, `null` quando sem base); Última compra = MAX. **O materializado guarda as somas-componente** (Σvolume, Σfaturamento, Σ(preuni·volume), Σ(margem·fat)), não os ponderados já calculados, para que o grupo seja re-agregável a partir das derivações.
- **Mix% (drill-down):** no grupo = `fatGrupo / fatTotalCliente`; na derivação = `fatDerivação / fatGrupo`. Dois campos distintos no DTO (`revenueShare` vs `revenueShareInGroup`).
- **Contrato da API:** endpoint **novo e dedicado**, servido do snapshot:

  `GET /api/overview/customers/:codCli/mix-grupos`

  DTO aninhado (reusa os nomes de campo do Mix atual):

  ```jsonc
  {
    "customerCode": number,
    "groups": [
      {
        "groupCode": string,                 // codgrp  (ou "OUTROS")
        "groupName": string,                 // desgrp  (ou "OUTROS PRODUTOS")
        "quantity": number, "volume": number, "revenue": number,
        "averagePrice": number,
        "marginPercentWeightedByRevenue": number | null,
        "lastPurchaseAt": string,            // ISO date
        "revenueShare": number,              // % do faturamento TOTAL do cliente
        "derivacoes": [
          {
            "derivationCode": string,        // codder (VARCHAR, "25" ≠ "25C")
            "quantity": number, "volume": number, "revenue": number,
            "averagePrice": number,
            "marginPercentWeightedByRevenue": number | null,
            "lastPurchaseAt": string,
            "revenueShareInGroup": number    // % DENTRO do grupo (drill-down)
          }
        ]
      }
    ]
  }
  ```

- **Ordenação (no servidor):** grupos por faturamento desc, `OUTROS` sempre por último; derivações por faturamento desc. A busca e o estado recolhido/expandido são responsabilidade do front.
- **Auth:** mesma matriz do Overview — `ADMIN`/`GERENTE_DPTO` qualquer cliente; `VENDAS` só quando `codRep = primaryCodRep`; checado no use-case via `assertOverviewCustomerAccess`.
- **Payload sem vazar ERP/Prisma:** snapshot → DTO/mapper na borda HTTP, como nos demais recortes do Overview.
- **Front:** a tabela plana de Produtos & Mix (`OverviewCustomerPurchasedProductsTable`) é substituída pela árvore; a seção "Deixou de comprar" e o snapshot per-SKU permanecem. Estado inicial tudo recolhido; busca casa `desgrp`/`codgrp`+`codder` (auto-expande match), não casa `codpro`.

## Testing Decisions

- **Seam primário (um, o mais alto) — já existente, não criar novo:** a função pura **`materializeOverviewCustomer<MixGrupos>(seed)`**, no mesmo ponto e com a mesma forma dos materializers atuais (`materializeOverviewCustomerPurchasedProducts`, `materializeOverviewCustomerWinsByGroup`). Ela recebe as linhas de venda do seed Senior (já carregando `codgrp`/`desgrp`/`codder` por linha) e devolve o snapshot em árvore. **Toda** a lógica de domínio (agregação por `(codgrp, codder)`, somas-componente, preço ponderado por volume, margem ponderada por faturamento, MAX de última compra, dois níveis de Mix%, bucket OUTROS, ordenação, corte de datas/validação de linha) vive aqui e é testada aqui com fixtures em memória — sem assertar SQL nem internals do Prisma.
- **Bom teste = comportamento externo:** dado um fixture de linhas Senior, o snapshot resultante tem os grupos/derivações, totais, pesos e shares esperados; não testar montagem de string SQL nem chamadas de ORM.
- **Seams secundários (finos, poucos testes):**
  - **Step de sync** em `createOverviewCustomerSyncSteps` — teste de fiação: dado o seed query duplo, o step produz `customers` no formato publicado (prior art: `createOverviewCustomerSyncSteps.test.ts`).
  - **Use-case + auth** — ADMIN/GERENTE leem qualquer cliente; VENDAS fora da carteira → 403 (prior art: `assertOverviewCustomerAccess.test.ts`, `GetOverviewCustomerGroupQuotesUseCase.test.ts`).
  - **Rota HTTP** — contrato/forma do DTO e auth na borda (prior art: `overviewCustomerDetailRoutes.test.ts`).
- **Casos a cobrir no materializer:** vários codpros do mesmo grupo somando numa única derivação; `25` vs `25C` como linhas distintas; grupo com uma só derivação; codpro sem grupo → OUTROS (e OUTROS por último); margem `null` quando nenhuma linha tem margem; volume do `101072` dividido por 2; preço médio ponderado ≠ média simples; Mix% do grupo somando ~100% no cliente e Mix% das derivações somando ~100% dentro do grupo; linha fora do corte (`datemi < 2024-01-01`) ignorada; cliente sem faturamento não aparece.
- **Prior art de fixture/pipeline:** `OverviewCustomerSyncPipeline` (unit + integration) e os materializers existentes do Overview; espelhar para o novo recorte.

## Out of Scope

- **Análise 5×5 / GroupQuotes** (aba Visão Geral 360°) — permanecem como estão; refatoração própria em outra sessão. Só se compartilharem componente a comparação 5×5 pode ser removida junto.
- **Seção "Deixou de comprar"** — feature à parte, intacta.
- **Endpoint/snapshot per-SKU `produtos-comprados`** — mantido para outros consumidores; não é substituído.
- **Nome/descrição da derivação** — não exibimos; só o código `codder`.
- **Join em `e150der`/`usu_codemb`** — desnecessário: `codder` já identifica a embalagem globalmente neste recorte.
- **Convergência das duas leituras por `codgrp`** (mix por embalagem aqui vs. negociação 5×5 na Visão Geral) — aceita a coexistência por ora.

## Further Notes

- Origem: sessão de grilling + domain-modeling (2026-12-11). Contratos travados no [ADR 0001](../../backend/src/features/overviewCustomer/docs/adr/0001-produtos-mix-por-grupo-e-derivacao.md) (Status: Accepted).
- Hard rules respeitadas: Sapiens é verdade; scoping por role/`codRep` no use-case; sem crescer legacy; DTO/mapper na borda HTTP; nada em tempo real.
- Ponto de atenção: o `LEFT JOIN grppro` na query Senior (em vez do mirror) é divergência consciente do step `ganhos-por-grupo`; se o volume de linhas pesar, reavaliar mover para o mirror sem mudar o seam do materializer.
