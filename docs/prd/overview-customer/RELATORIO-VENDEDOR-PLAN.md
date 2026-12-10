# Plano — Tela do cliente como "relatório pro vendedor"

Planejamento de **quais dados a tela do cliente (`/crm/:clienteId`) mostra pro vendedor** e com que regra.
Origem: sessão de grilling (2026-12-09). Este documento é **planejamento de dados**, não implementação.
Estende o [PRD.md](./PRD.md) do Customer Overview — **aditivo**, mantém a estrutura atual.

## Enquadramento

- **Objetivo:** o vendedor/analista entende "como está este cliente e o que vender" **na primeira dobra**, sem caçar entre abas.
- **Natureza:** só planejamento de dados da tela do cliente. **Implementação, PDF e aba Relatórios são de outros agentes.**
- **Arquitetura (herdada, não muda):** tudo é calculado no **sync noturno** e gravado no **snapshot** (`OverviewCustomerSnapshot.payload`, swap atômico). A página **só lê o Postgres** — nunca bate no Senior em request. Não há real-time. Cache = snapshot (server) + React Query (front). Sem Redis. Todo dado é **"posição da última sincronização"**.

## Escopo

**Dentro:**
1. Bloco **"Resumo pro vendedor"** na primeira dobra (status + sinais + top mix + top parados).
2. **Sinais nomeados reais** substituindo o `OverviewCustomerHealthScoreMock` (a spec visual já mandava omitir o gauge — seção 2 e 7 de [03-visual-spec.md](../../../frontend/src/features/overviewCustomer/docs/refactor/03-visual-spec.md)).
3. Seção **"Deixou de comprar"** (preenche o placeholder "Oportunidades — Em breve" da seção 7 da spec).
4. **Relevância/ABC do cliente na carteira** do vendedor responsável.

**Fora (outros agentes / fases):**
- **PDF do cliente** → outro agente.
- **Aba Relatórios** ("clientes por produto") → agente dedicado.
- **Pedidos em aberto** (carteira não faturada) e **financeiro / contas a receber** → descartados desta entrega.
- **Cross-sell por segmento** → fase 2 (definição travada abaixo, não implementar agora).

## Apresentação — regra de cor (badges/gadgets, não "frase montada")

Escala semântica contida (ver nova "Semantic Status Rule" em [DESIGN.md](../../../DESIGN.md)): **success** (verde `--primary`), **warning** (âmbar — *token `--warning` ainda não existe, criar*), **danger** (`--destructive`), **neutral** (`--muted-foreground`). Verde = estado positivo, não "clicável". "Estável" é **neutro**, não ganha cor nova. Sem gauge, sem score numérico.

---

## Inventário de dados

### A. Primeira dobra — "Resumo pro vendedor" (novo bloco, abaixo do hero)

| Dado | Origem | Regra / limiar | Cor |
|---|---|---|---|
| **Status geral do cliente** (badge) | derivado no sync | 4 estados de `tendência` + `recência` (ver regra abaixo) | success / neutral / warning / danger |
| **Recência** (gadget `120 d · ciclo 45 d`) | `summary.daysSinceLastPurchase`, `summary.purchaseFrequencyDays` | ≤ ciclo = success; 1×–2× ciclo = warning; > 2× ciclo = danger | por limiar |
| **Tendência 12m** (gadget + sparkline) | série mensal → **novo agregado** | faturamento últimos 12m vs 12m anteriores; faixa morta ±10% → subindo / estável / caindo | success / neutral / danger |
| **Produtos parados** (gadget "N parados") | produtos → **novo agregado** | contagem de SKUs "parados" (regra em C) | 0 = success; 1–3 = warning; 4+ = danger |
| **Relevância na carteira** (badge `Cliente A · 12%`) | **novo agregado por codRep** | classe A/B/C (Pareto) sobre faturamento 12m da carteira do `primaryCodRep`; % como detalhe | A=success; B=neutral; C=danger |
| **Margem / Concentração ABC** (secundário) | `summary.marginPercentWeightedByRevenue`, ABC existente | sinal secundário, menos destaque | semântico |
| **Top 3 do mix** | `purchasedProducts` (ordenado por `revenueShare`) | 3 primeiros + link "ver todos" → aba Produtos | — |
| **Top 3 que parou de comprar** | seção C | 3 primeiros + link → aba Produtos | danger/neutral |

**Regra do status geral (4 estados):**
- **Ativo/saudável** (success): tendência ≥ estável **e** recência ≤ ciclo.
- **Estável** (neutral): tendência dentro de ±10% **e** recência ≤ 2× ciclo.
- **Em atenção** (warning): tendência caindo **ou** recência entre 1× e 2× ciclo.
- **Em risco** (danger): tendência caindo **e** recência > 2× ciclo.

### B. Hero (ajuste, não reescrita)

Mantém identidade (tradeName, código, CNPJ, segmento, cidade/UF, filial MGA/CTB/BOTH, `primaryCodRep`, datas de cadastro/1ª/última compra) e os KPIs de faturamento 30d/12m. **Remove o health score mock**; o "como está" passa a viver no bloco Resumo (A).

### C. "Deixou de comprar" (nova seção; resumo + aba Produtos & Mix)

| Dado | Origem | Regra |
|---|---|---|
| Lista de SKUs parados | produtos → **novo agregado** | SKU comprado nos **últimos 12m** mas **sem compra há > frequência média daquele SKU** (ciclo por produto, que já é calculado) |
| Ordenação | — | por **faturamento histórico do SKU** desc (maior oportunidade perdida no topo) |
| Coluna "tempo parado" | — | dias desde a última compra do SKU (coluna, não ordenação primária) |
| Tamanho | — | top 5 no resumo; lista completa na aba Produtos & Mix |

### D. Abas (inalteradas na estrutura — recebem o detalhe)

`Visão Geral 360°` · `Histórico & Gráficos` (gráfico mensal = visão profunda da tendência) · `Produtos & Mix` (recebe lista completa de "deixou de comprar") · `Movimentação Recente`.

---

## Novos agregados a materializar no sync noturno

1. **Tendência 12m:** faturamento(últimos 12m) vs faturamento(12m anteriores) → %Δ + rótulo (±10%). Por cliente.
2. **Produtos parados:** por cliente, lista de SKUs pela regra do ciclo-por-SKU, com faturamento histórico e dias parado.
3. **Relevância/ABC de carteira:** passo de **agregação cross-cliente por `codRep`** — ranqueia clientes do representante por faturamento 12m, atribui classe A/B/C (Pareto) e % da carteira. Calculado sobre o `primaryCodRep`; ADMIN/Gerente veem a relevância **da carteira do responsável**, não global.

Todos seguem o padrão de parity test contra o snapshot (ver Testing Decisions do PRD).

## Fase 2 (definição travada, fora desta entrega)

**Cross-sell por segmento:** produtos que clientes do **mesmo ramo de atividade** (`desram` via `e026ram`) compram e este não. Comparar contra **todos** os clientes do segmento (base inteira). Mostrar **agregado, nunca nominal** (ex.: "68% dos clientes do seu segmento compram o produto Y") — assim não vaza carteira de outro vendedor.

## Autorização (inalterada)

`CRM_ACCESS_ROLES = [ADMIN, GERENTE_DPTO, VENDAS]`. VENDAS só o próprio `codRep`; ADMIN/Gerente todos. A relevância de carteira é sempre sobre o `primaryCodRep` do cliente.
