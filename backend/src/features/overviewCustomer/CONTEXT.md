# Overview Customer

Customer Overview (visão 360º): read model no Postgres alimentado por sync noturno das consultas Senior versionadas em `docs/prd/overview-customer/sql/`.

## Language

**Sync run**:
Uma execução do pipeline overnight (ou disparada por admin). Tem steps nomeados e status RUNNING | SUCCEEDED | FAILED.
_Avoid_: job genérico, cron tick sem registro

**Sync step**:
Unidade nomeada do pipeline (ex.: dados-gerais-cliente, resumo-comercial, ganhos-por-grupo). Retry budget: até 3 attempts.
_Avoid_: retry do pipeline inteiro neste slice

**Served snapshot**:
O read model publicado que a API serve. Só troca em publish atômico após todos os steps required sucederem.
_Avoid_: servir dados de um run FAILED

**lastSuccessfulSyncAt**:
Timestamp do último publish bem-sucedido. Não avança em falha.
_Avoid_: finishedAt de run failed

## Análise para o vendedor

**Status do cliente**:
Classificação do cliente em um de quatro estados — Ativo/saudável, Estável, Em atenção, Em risco — derivada de `tendência` + `recência` no sync. Renderizada como badge semântico, nunca como score numérico.
_Avoid_: health score, nota 0–100, gauge, semáforo

**Cliente em risco**:
Estado do `Status do cliente` quando a tendência está caindo **e** a recência passou de 2× o ciclo do cliente. É o pior estado, não um cliente perdido.
_Avoid_: churn confirmado, cliente perdido, inadimplente

**Tendência**:
Variação de faturamento dos últimos 12m contra os 12m anteriores, com faixa morta de ±10% (subindo / estável / caindo). Agregada no sync.
_Avoid_: crescimento MoM, projeção, forecast

**Produto parado**:
SKU que o cliente comprou nos últimos 12m mas está sem comprar há mais que a frequência média daquele próprio SKU. Ordenado por faturamento histórico (maior oportunidade perdida no topo).
_Avoid_: produto perdido, churn de item, oportunidade

**Relevância de carteira (ABC de cliente)**:
Classe A/B/C do cliente dentro da carteira do `primaryCodRep`, por Pareto sobre faturamento 12m; % da carteira é o detalhe. Sempre sobre a carteira do representante responsável, nunca global.
_Avoid_: ranking global, importância absoluta, ABC de produto (é outro ABC)

## Seams

- `OverviewCustomerSyncPipeline` — orquestração (retry, publish/retain, concurrency, retryFailedStep)
- HTTP `/api/overview/sync/*` — ADMIN-only admin surface (status, list runs, retry failed step)
