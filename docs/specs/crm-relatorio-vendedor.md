# Spec — Tela do cliente como relatório pro vendedor

Estende o Customer Overview (`/crm/:clienteId`) de forma **aditiva**. Fonte de planejamento: [RELATORIO-VENDEDOR-PLAN.md](../prd/overview-customer/RELATORIO-VENDEDOR-PLAN.md). Vocabulário: [overviewCustomer/CONTEXT.md](../../backend/src/features/overviewCustomer/CONTEXT.md). Não revoga o [PRD.md](../prd/overview-customer/PRD.md) — usa as mesmas regras comerciais e a mesma arquitetura de sync noturno.

## Problem Statement

O vendedor abre a tela de um cliente no CRM e não consegue responder, numa olhada, "como está este cliente e o que eu vendo pra ele?". A informação existe, mas está espalhada entre quatro abas e exige leitura de KPIs crus; o "estado" do cliente hoje é um *health score* mock, sem significado real. Falta também o ângulo acionável do vendedor: o que o cliente parou de comprar e o quanto este cliente pesa na carteira dele.

## Solution

Transformar a primeira dobra da tela do cliente num **Resumo pro vendedor**: um veredito de **status do cliente** (badge semântico) e um conjunto de **sinais nomeados** — recência vs. ciclo, tendência 12m, produtos parados, relevância na carteira — somados a um recorte do mix e do que ele deixou de comprar. As quatro abas permanecem como o detalhe. Todos os derivados novos são calculados no **sync noturno** e materializados no snapshot; a página só lê o Postgres. Nada em tempo real, nenhuma nova batida no Senior em horário comercial.

## User Stories

1. As a vendedor, I want to see a plain-language **status do cliente** (Ativo/saudável, Estável, Em atenção, Em risco) at the top of the customer page, so that I grasp the relationship in two seconds without reading KPIs.
2. As a vendedor, I want the status to be a **badge semântico colorido**, not a numeric score, so that it is honest and explainable.
3. As a vendedor, I want a **recência** signal showing days since last purchase against the customer's own ciclo (frequency), so that I judge the gap relative to how this customer actually buys.
4. As a vendedor, I want the recência signal colored by threshold (≤ ciclo = saudável, 1×–2× ciclo = atenção, > 2× ciclo = risco), so that a long gap is visible at a glance.
5. As a vendedor, I want a **tendência 12m** signal (faturamento últimos 12m vs. 12m anteriores, ±10% dead-band → subindo/estável/caindo) with a small sparkline, so that I see direction, not just a point value.
6. As a vendedor, I want a **produtos parados** signal showing how many SKUs the customer stopped buying, so that I have a concrete selling angle.
7. As a vendedor, I want a **relevância na carteira** signal classifying the customer as A/B/C within my portfolio (and the % of my portfolio), so that I know whether this account is worth fighting for.
8. As a vendedor, I want **margem ponderada** and **concentração ABC** as secondary signals, so that I have context without them competing with the primary signals.
9. As a vendedor, I want the primary signals (status, recência, tendência, produtos parados, relevância) above the fold **without clicking a tab**, so that the answer is immediate.
10. As a vendedor, I want a **Top do que ele compra** (top 3 by revenue share) in the summary with a link to the full products tab, so that I recall the mix fast.
11. As a vendedor, I want a **Top do que ele parou de comprar** (top 3) in the summary with a link to the full list, so that I prepare the visit.
12. As a vendedor, I want a **Deixou de comprar** section listing SKUs bought in the last 12 months but silent for longer than that SKU's own average ciclo, so that "parou" respects each product's natural cadence.
13. As a vendedor, I want the Deixou de comprar list ordered by the SKU's **faturamento histórico** (descending), so that the biggest lost opportunity is on top.
14. As a vendedor, I want a **tempo parado** column (days since the SKU's last purchase) in that list, so that I can sort/read recency without it driving the primary order.
15. As a vendedor, I want the top 5 stopped SKUs in the summary and the full list in the Produtos & Mix tab, so that the summary stays scannable.
16. As a gestor/ADMIN, I want to open any customer and see the same status and signals, with relevância computed over the **carteira do `primaryCodRep`** (the responsible rep), so that the signal is meaningful and not "global".
17. As a VENDAS user, I want these signals only for customers where I am the primary rep (same scoping as today), so that no portfolio leaks across reps.
18. As a user, I want the existing hero to lose the mock health score (the "estado" now lives in the summary), so that there is no fake number on the page.
19. As a user, I want the four tabs (Visão Geral 360°, Histórico & Gráficos, Produtos & Mix, Movimentação Recente) kept as the detail, so that nothing validated is removed.
20. As a user, I want the monthly evolution chart to remain the deep view behind the tendência signal, so that I can inspect the series.
21. As a user, I want every new figure labeled as **posição da última sincronização**, so that I do not mistake it for live data.
22. As the system, I want the tendência, produtos parados, and relevância de carteira computed in the **overnight sync** and stored in the snapshot, so that the page reads only Postgres and the status/badges always agree with the numbers shown.
23. As a developer, I want a cross-customer **aggregation step by `codRep`** in the sync that ranks a rep's customers by 12-month revenue and assigns A/B/C (Pareto) + portfolio share, so that relevância is a materialized fact.
24. As a developer, I want each new aggregate covered by parity tests against a fixture at the Overview seam, so that the read model does not drift.

## Implementation Decisions

- **Bounded context:** Overview Customer (`overview_customer` / `/api/overview/...`). No new context. Follows the existing feature-folder vertical slices; no legacy root controllers/services.
- **Arquitetura (herdada, inalterada):** derivados calculados no `OverviewCustomerSyncPipeline` (steps nomeados, retry ≤3, publish atômico, retenção do último snapshot bom). Request lê só Postgres. Sem Redis, sem tempo real. Cache de leitura = snapshot (server) + React Query (front).
- **Status do cliente (veredito):** derivado de `tendência` + `recência`. Quatro estados: **Ativo/saudável** (tendência ≥ estável **e** recência ≤ ciclo), **Estável** (±10% **e** recência ≤ 2× ciclo), **Em atenção** (caindo **ou** recência 1×–2× ciclo), **Em risco** (caindo **e** recência > 2× ciclo). Renderizado como badge semântico; **nunca** um número.
- **Cor semântica:** escala success/warning/danger/neutral da nova *Semantic Status Rule* em `DESIGN.md`; "Estável" é neutro (não ganha cor nova). Requer criar um token `--warning`/âmbar (não existe na paleta base hoje).
- **Recência:** reusa `summary.daysSinceLastPurchase` e `summary.purchaseFrequencyDays` (ciclo). Limiares relativos ao ciclo do cliente, não fixos.
- **Tendência 12m:** faturamento(últimos 12m) vs faturamento(12m anteriores), %Δ + rótulo com faixa morta ±10%. Deriva da série mensal já materializada; novo campo no snapshot por cliente.
- **Produto parado:** SKU faturado nos últimos 12m sem compra há mais que a frequência média **daquele SKU** (ciclo por produto, já calculado em `purchasedProducts`). Lista por cliente ordenada por faturamento histórico desc; carrega `faturamentoHistorico`, `cicloSku`, `diasParado`, `ultimaCompra`.
- **Relevância de carteira (ABC de cliente):** novo **step de agregação cross-cliente por `codRep`** no sync: ranqueia clientes do rep por faturamento 12m, atribui classe A/B/C por Pareto e `percentualCarteira`. Chave de leitura = `primaryCodRep` do cliente (ADMIN/Gerente veem a relevância da carteira do responsável, não global).
- **Payload do snapshot:** novos campos por cliente na seção de summary/identity (status, tendência, relevância) e uma nova coleção de `stoppedProducts[]`. Expostos via DTO/mapper — sem vazar shape do Prisma/ERP.
- **API:** sem rota nova obrigatória — os sinais entram no payload do `GET /:clienteId` (first paint) e a lista completa de "deixou de comprar" pode acompanhar `GET /:clienteId/purchased-products` ou um `GET /:clienteId/stopped-products` dedicado (decisão do implementador; preferir estender o contrato existente). Scoping por `codRep` permanece no use-case (`assertOverviewCustomerAccess`).
- **Front:** novo bloco "Resumo pro vendedor" abaixo do hero em `OverviewCustomerDetailView`; remover `OverviewCustomerHealthScoreMock`. Abas e seus componentes inalterados na estrutura; "Deixou de comprar" entra na aba Produtos & Mix (lista completa) e como teaser no resumo. Gráfico mensal (`recharts`) permanece como visão profunda da tendência.

## Testing Decisions

- **Seam primário (um, o mais alto):** a fronteira de aplicação do Overview Customer — (1) resultados do pipeline de sync escritos no read model, (2) respostas HTTP sob auth. É o mesmo seam que o PRD já definiu; **não** introduzir seam novo. Alimentar o sync com extratos Senior gravados / `FakeSapiens`, não assertar SQL nem internals do Prisma.
- **Bom teste = comportamento externo:** dado um fixture Senior, após o sync o snapshot e a API devolvem status/sinais/relevância/stopped-products esperados para um cliente; não testar a montagem de string SQL nem chamadas de ORM.
- **Casos a cobrir:** os quatro estados do status (limiares de recência relativos ao ciclo; dead-band ±10% da tendência); produto parado respeitando ciclo-por-SKU e ordenação por faturamento histórico; relevância A/B/C por `codRep` com Pareto e empate; cliente sem compras; ADMIN/Gerente lendo relevância da carteira do `primaryCodRep`; VENDAS negado fora da própria carteira (403).
- **Prior art:** `FakeSapiens` e os testes de feature de Order Loss / pedidos; espelhar para os doubles do Overview e os contratos HTTP. Parity test numérico contra o summary SQL confiável para ao menos um cliente-fixture (gate herdado do PRD).
- **Front:** first paint mostra o Resumo pro vendedor sem esperar seções lazy; 403 mostra access-denied.

## Out of Scope

- **Pedidos em aberto** (carteira não faturada) e **financeiro / contas a receber** — descartados.
- **PDF do cliente** — outro agente.
- **Aba Relatórios** ("clientes por produto") — agente dedicado.
- **Cross-sell por segmento** (produtos que clientes do mesmo `desram` compram e este não) — fase 2; definição travada no plano (agregado, nunca nominal), não implementar agora.
- **Comissão gerada pelo cliente** — descartado (sem fonte no sistema; aproximar violaria "Sapiens é verdade").
- **Semáforo de ciclo numérico / score 0–100** — substituído pelo status em badge.
- Refino de sazonalidade na tendência (só ±10% 12m vs 12m por ora).

## Further Notes

- Origem: sessão de grilling (2026-12-09), com `domain-modeling`. Mockup visual de referência: artifact "CRM · Relatório do Vendedor".
- Hard rules respeitadas: Sapiens é verdade (nada inventado); scoping por role/`codRep` no use-case; sem crescer legacy; DTOs/mappers no HTTP.
- Dependência de design: token `--warning`/âmbar a ser adicionado à paleta base antes da implementação visual dos badges.
- A relevância de carteira é a primeira funcionalidade do Overview que agrega **entre clientes** (por `codRep`); hoje todo agregado é por cliente. É o ponto de maior atenção de performance/corretude no sync.
