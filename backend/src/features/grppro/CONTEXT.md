# Grupos de Produto (grppro)

Ubiquitous language para **grupo de produto**, suas **derivações** (embalagens) e o uso
desses conceitos na leitura do **Mix do cliente** (Overview Customer → aba Produtos & Mix).
Fonte de verdade: ERP Sapiens (`poolbi.dbo.grppro` + linhas de venda). Espelho Postgres:
`produto_grupo_map` (ver [PRD grppro](../../../../docs/prd/grppro-sync-cadastro/PRD.md)).

## Language

| Termo | Definição | Evitar / aliases |
| ----- | --------- | ---------------- |
| **Grupo de produto** | Agrupamento comercial de produtos no ERP, identificado por `CODGRP` (`G` + 3 dígitos) com nome `DESGRP`. Cardinalidade: **1 grupo → N produtos**. É o **nível de exibição** do Mix do cliente. | "categoria" solta; tratar `DESGRP` como chave (a chave é `CODGRP`) |
| **CODGRP** | Código do grupo. Chave canônica para filtrar/agrupar. | Agrupar só por `DESGRP` (nomes podem repetir) |
| **DESGRP** | Nome/descrição do grupo, exibido ao vendedor. | Usar como identidade |
| **Produto** | Item do cadastro ERP, identificado por `CODPRO`. **1 produto → no máx. 1 grupo**. Relevante internamente, mas **não é nível de exibição** no Mix do cliente: fica somado e oculto dentro do grupo. | Mostrar os N codpros do grupo como linhas (comportamento antigo da tela) |
| **Derivação** | Variação **abaixo do `CODPRO`** que **é** o tipo de embalagem. Carregada na linha de venda em `e140ipv.codder`, um **código de embalagem GLOBAL** (mesmo código = mesma embalagem em qualquer produto, ex.: `5`, `45`). **`codder` é VARCHAR, não número**: existem derivações como `25` e `25C` — o sufixo marca **derivação por filial** e **`25` ≠ `25C`**. É exibida pelo **próprio código** (`Derivação 25`), sem nome. No Mix do cliente, é o **nível que aparece ao expandir o grupo**. | Confundir com `cplipv`; supor `codder` sequencial por produto; tratar como número; cortar o sufixo (`25` = `25C`) |
| **Embalagem** | É a própria **derivação**: o `codder` identifica a embalagem de catálogo. | Misturar com a **Embalagem IBC** (abaixo) |
| **Agregação do Mix** | Dentro de um grupo, uma linha de derivação soma **todas as linhas de venda** com o mesmo **(`codgrp`, `codder`)** — por cima de todos os `codpro` do grupo. | Agrupar por `codpro`; agrupar só por `codder` sem o `codgrp` |
| **Mix do cliente** | Leitura, na aba Produtos & Mix, do que o cliente compra — agora organizada por **grupo → derivação** (antes: lista plana por `codpro`/`cplipv`). | "produtos comprados" como lista plana de SKU |

## Distinções que NÃO podem colapsar

- **Derivação (CRM/venda) ≠ Embalagem IBC.** No módulo IBC, "Embalagem" = `der.usu_codemb` com o
  valor **251001** marcando linha de container (ver [UBIQUITOUS_LANGUAGE.md](../../../../UBIQUITOUS_LANGUAGE.md)).
  Aqui, derivação é a apresentação comercial do produto vendido — mesmo campo-família `der`, uso diferente.
- **Derivação ≠ `cplipv`.** `cplipv` é texto livre do item da nota; a derivação é o código `codder`.
  O texto pode servir de **rótulo**, mas a identidade/agrupamento não sai dele.
- **Grupo ≠ Produto.** Agrupar por grupo não é listar produtos; o produto é somado para dentro do grupo.

## Resolvido (grilling 2026-12-11)

- **Chave de agregação da derivação:** **(`codgrp`, `codder`)**. O `codder` é global (mesmo número =
  mesma embalagem entre produtos), então soma corretamente entre todos os `codpro` do grupo.

- **Rótulo da derivação:** o **próprio `codder`** (`Derivação <codder>`). Sem nome/descrição. `codder`
  é VARCHAR com identidade exata (`25` ≠ `25C`, o `C` = por filial).
