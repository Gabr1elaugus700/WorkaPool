# IBC

Track physical IBC containers as identifiable assets across custody, commercial modality, quality, and return obligations — not as anonymous stock quantity. Focus is the **container**, not product shelf life.

## Language

**IBC**:
A physical intermediate bulk container treated as a uniquely identified asset (identifier number + QR). Stock counts are projections over IBCs, not the source of truth.
_Avoid_: Estoque (as if quantity alone answered custody/quality), Container genérico sem identidade, validade do produto químico (out of this context)

**Data limite de uso**:
The last date this IBC asset may still be used in circulation. Property of the IBC itself.
_Avoid_: Validade (alone), prazo de devolução, shelf life do produto

**CODIGO_EMBALAGEM (Sapiens)**:
ERP field `der.usu_codemb` on the Pedido item line. Value **251001** identifies a container (IBC) line. Exposed via `QUERY_GET_PEDIDOS_BY_CARGA` (not the general pedidos BASE query).
_Avoid_: treating packaging code as a quantity, legacy code 251004, invented name QUANTIDADE_EMBALAGEM

**VOLUME_EMBALAGEM (Sapiens)**:
ERP field `der.usu_qtdmve` — packaging volume/capacity. Divisor in the container-count formula. Not the expected container count itself.
_Avoid_: calling this “quantidade esperada”, conflating with CODIGO_EMBALAGEM

**QUANTIDADE_PEDIDO (Sapiens)**:
ERP field `ipd.qtdped` — ordered quantity on the line. Numerator in the container-count formula (only when CODIGO_EMBALAGEM = 251001).
_Avoid_: treating raw qtdped as container count without dividing by VOLUME_EMBALAGEM

**INCLUSO (Sapiens)**:
ERP field `ipd.usu_embinc` on a **container** line only. After trim/upper: `"S"` → Venda count; any other value (incl. null/empty) → Empréstimo count. Ignored on non-251001 lines.
_Avoid_: applying INCLUSO to non-container packaging, calling INCLUSO=N “Troca” at outbound

**CargaDespacho**:
Intermediate record when logistics **closes a Carga**: links the cargo to one truck (`Trucks`). Truck mandatory at close; motorista not required in v1 (#89). 1:1 per cargo. Audit: who closed, when.
_Avoid_: Caminhao (deprecated freight table), closing cargo without truck, requiring motorista on close, multiple dispatches per cargo in v1

**AlocacaoIbc**:
Link between an IBC and a **Carga** during yard preparation. `numPed` stays empty on the way out. Not item-level. The Pedido is born on the return, when ALMOX points an eligible Pedido from the Relatório de Viagem. Mutable until `ExpedicaoIbc`; immutable after. The cap is the sum of expected quantities of eligible Pedidos on the foto; a **Pedido misto** stays outside that sum.
_Avoid_: choosing the Pedido on the way out, item-level allocation, treating allocation as confirmed customer custody, linking Inapto, in-transit, no-cliente, entrada pendente, or substituído IBCs

**ExpedicaoIbc**:
The act of **closing expedition** after preparation: the count of IBCs linked to the Carga equals the sum of expected quantities of eligible Pedidos on a FECHADA cargo. A different count is refused. Creates audit record; moves allocated IBCs to **Em viagem**; locks `AlocacaoIbc` records, still without a Pedido.
_Avoid_: "Saída da empresa" (use Fechar expedição), closing expedition on ABERTA cargo, closing pedido by pedido, LancamentoIbc (deprecated name)

**Transbordo**:
Unload the product at the customer and bring **the same** company IBC back. Custody at the customer is momentary; the asset identity does not change hands.
_Avoid_: Troca, Empréstimo, “devolver um vazio” when you mean the same numbered IBC

**Troca de IBC**:
A 1:1 ownership swap: one company IBC left at the Cliente is replaced by one inbound container. Identified at **Fechar Viagem**, it is a **Troca realizada**. Not identified then, it is a **Troca futura**.
_Avoid_: Transbordo, Retornou no caminhão, Chegaram a mais, counting the swap without naming the outbound IBC

**Troca futura**:
A **Troca de IBC** whose inbound is not identified at **Fechar Viagem**. The outbound IBC stays at the Cliente with a 90-day **Prazo de devolução** and one **Saldo** debt, shown under the representative and under the client. A Pedido somente incluso does not accept Troca. A swap whose container never came back has no **Stage de troca** and is still that debt.
_Avoid_: Troca realizada, Chegaram a mais, accepting Troca on a Pedido somente incluso, two debts for one outbound, a Troca futura that is not em aberto

**Troca realizada**:
A **Troca de IBC** whose replacement is an IBC already identified at **Fechar Viagem**. The container that stays with the Cliente becomes the **Abertura**, abated on the next troca. The container that came back goes to **Entrada no pátio** and is not the debt left open. There is no **Stage de troca**.
_Avoid_: closing the one that stayed, Chegaram a mais, calling the link a crédito, leaving the client with nothing em aberto

**Abertura**:
The open return of one IBC that is with the Cliente. Each container has its own **Prazo de devolução**. **Saldo** lists each one under the representative and under the client. A troca abates the container that came back and leaves open the container that stayed. That abertura is abated on the next troca, when that same container comes back. Cadastro of the container that arrived does not abate it.
_Avoid_: crédito, one due date for the whole client, Data limite de uso, abating the one that stayed because the other was cadastrado

**Ciclo da troca**:
An identified **Troca de IBC** abates the container that came back and opens one **Abertura** for the container that stayed. A client with two containers out has two aberturas, each with its own **Prazo de devolução**.
_Avoid_: one shared due date per client, Data limite de uso, closing both sides, a client balance of zero after a swap

**Stage de troca**:
The **Entrada no pátio** place for a container that came back on this trip without an identificador. It stores the outbound carga, the outbound IBC, the cliente and the pedido, and it stays there across days until cadastro. Cadastro on that card chooses the grupo and may be **Não homologado** (with grupo or **Container universal**). The new IBC is linked to the outbound. Inspeção comes after cadastro. The outbound stays a **Troca futura** — the **Abertura** of the container that remained with the Cliente.
_Avoid_: Retornou no caminhão, inheriting the outbound's product, forcing Homologado, abating the outbound at cadastro, an inbound already named by identificador

**Chegaram a mais**:
Containers that arrived on the trip beyond the ones that went out on this carga. At **Fechar Viagem** they are only a quantity (`+` / `−` on the total). On close, each unit becomes one anonymous card at **Entrada no pátio** of this carga. Origin is optional and company-wide: the operator may search or pick the exact container that is an open **Abertura** or a former **Venda** anywhere in the pool, or leave the card without origin and cadastrar a new IBC. Pointing an **Abertura** closes that same container's debt at the client where it stayed in custody — never another client's, never another container's debt under the same client — and the card becomes that IBC's entrada for inspeção. Without that debt, or when the open allocation's client is not the client on the debt, the point is refused (`422 IBC_CHEGARAM_A_MAIS_DIVIDA_DIVERGENTE`) and nothing is written. Pointing a former **Venda** is a **Crédito de container** and also goes to inspeção. A new IBC uses the same cadastro as Gestão de IBC (data limite de uso, homologação, grupo), then that card becomes its entrada for inspeção and closes no **Abertura**. The same container may occupy only one Chegaram a mais card at a time; a second claim is refused while the first still points at it.
_Avoid_: identifying them at Fechar Viagem, Excedente rows on Fechar Viagem, restricting origin to this carga's clients, Voltaram a mais, a count that opens nothing, Stage de troca, closing a debt of a client where this container did not stay, a new IBC closing a debt, picking any debt of a client instead of that container, two cards claiming one container

**Crédito de container**:
A container that had been closed as **Venda** (embalagem inclusa) and comes back identified. It belongs to the representative of the Pedido of that saída. The seller can use it later to abate an open **Abertura** of theirs. Applying that abatement is not part of this return flow.
_Avoid_: a credit for another seller, refusing the code, an automatic abatement on **Entrada no pátio** in this slice, calling a **Troca realizada** a credit

**Empréstimo**:
Prolonged custody of the **same** company IBC at the Cliente, with an obligation to return that same identifier and an expected return date. Transbordo does not create one. A **Troca futura** is a different open return: the client owes a replacement, not that same identifier back.
_Avoid_: Transbordo, Troca de IBC, Troca futura, Venda

**Venda**:
Definitive transfer of IBC ownership to the Cliente; the asset leaves the company pool with no return obligation. If the packaging must come back, that is Empréstimo in this context — even when the chemical on the Pedido was sold.
_Avoid_: Empréstimo, Troca futura, calling a returnable IBC a “venda” inside this module

**Inspeção de IBC**:
A recorded quality check of an IBC. The operator answers every **active** checklist item from the quality POP catalog: numeric items with an integer score 0–10; sim/não items with `SIM` or `NAO` and optional per-item `observacao` (max 500). Yields aptidão and condition history.
Registered via `POST /api/ibc/:id/inspecoes` `{ checklistModeloId, respostas: [{ checklistItemId, nota? | resposta?, observacao? }], observacao? }` (ADMIN/ALMOX, 201 `{ inspecao, ibc: { aptidao, motivoInaptidao, primeiraInspecaoEm }, aviso? }`). The inspeção is saved and aptidão recalculated in one transaction with the `Ibc` row locked. Refusals, in precedence order: role 403; invalid body (wrong field for item tipo, nota outside 0–10, observação > 500) 400 `IBC_INSPECAO_INVALID_BODY`; missing or baixado IBC 404 `IBC_NOT_FOUND`; Em viagem 409 `IBC_EM_VIAGEM`; checklist not linked 422 `IBC_CHECKLIST_NAO_VINCULADO`; inactive checklist 422 `IBC_CHECKLIST_INATIVO`; active numeric item but checklist missing minimas 422 `IBC_INSPECAO_CHECKLIST_SEM_MINIMAS`; missing active item, wrong tipo field, or unknown/duplicate item 422 `IBC_INSPECAO_RESPOSTAS_INCOMPLETAS`. A reprovada inspeção on an IBC with an open alocação still returns 201, keeps the alocação and adds `aviso: { code: "IBC_ALOCADO_INAPTO", codCar, numPed }`.
Evaluation: numeric critical ≥ `notaMinimaCritico`; average of non-critical **numeric** items ≥ `mediaMinima` (sim/não excluded); every **bloqueante** sim/não must match `respostaEsperada` (non-bloqueante mismatch is stored but does not reprove). Checklist with only sim/não active items snapshots `notaMinimaCritico`/`mediaMinima` as null.
Each inspeção is immutable and snapshots limits, `mediaObtida`, and per resposta `tipo`, `descricao`, `critico`, `nota` or `resposta`, `respostaEsperada`, `bloqueante`, `observacao`; later edits to the item or checklist never rewrite history. `GET /api/ibc/:id/inspecoes` lists them newest first with full resposta snapshots; missing IBC 404 `IBC_NOT_FOUND`; never inspected → `[]`.
_Avoid_: treating “qualidade” as a single vague field with no checklist, hardcoding factors only in UI without a catalog table, editing or deleting a recorded inspeção

**Item de checklist**:
A cadastrable quality POP factor/question in the single shared catalog (`ChecklistItem`, also used by Vistoria). Each row has `tipo`: `NUMERICO` (default, existing rows) or `SIM_NAO`. Numérico uses `critico` (per item, in every checklist). Sim/não uses `respostaEsperada` (`SIM` \| `NAO`) and `bloqueante` (both required on create; no default); `critico` is always false and not accepted on write. Vistoria OS may still create with só `descricao` → `NUMERICO`. `POST /api/ibc/checklist-itens` (201) and `PATCH /api/ibc/checklist-itens/:itemId` (200) are ADMIN/ALMOX; list is open to checklist readers. Body without `tipo` is numérico. Changing `tipo` clears the other type's fields (numeric → sim/não requires `respostaEsperada` + `bloqueante`; sim/não → numeric resets `critico` to false unless sent). Editing tipo or sim/não fields does not rewrite checklists or past inspeções. Invalid combination → 400 `IBC_CHECKLIST_ITEM_INVALID_BODY`. An inactive item cannot be added to checklists but stays in history.
_Avoid_: embedding checklist only as code constants with no admin cadastro, marking "crítico" per checklist instead of per item, storing sim/não answers on the catalog row instead of on inspeção resposta

**Checklist de IBC**:
A named set of catalog items (e.g. "Checklist Soda", "Estrutural") stored in `ChecklistModelo` with `tipo = IBC`, ordered items (`ChecklistModeloItem.ordem`), `notaMinimaCritico` and `mediaMinima` (0–10 when the list includes at least one numeric catalog item, otherwise both null), and `ativo`. Vistoria screens only see `tipo = VISTORIA`.
Managed via `/api/ibc/checklists` (GET/POST) and `/api/ibc/checklists/:checklistId` (GET/PATCH); reads ADMIN/ALMOX/LOGISTICA/GERENTE_DPTO, writes ADMIN/ALMOX. Each checklist also stores `momentos` (`IbcChecklistMomento[]`, default `[]`): zero, one or many of `ENTRADA_PATIO`, `SAIDA_VIAGEM`, `CADASTRO`, `CONVERSAO`. Empty means **Avulso**. `itensIds` is the full ordered list (array index = `ordem`, no duplicates, at least one); sending it on PATCH replaces all items. POST/PATCH accept optional `momentos` (no duplicates; unknown value → 400 `IBC_CHECKLIST_INVALID_BODY` and the checklist is unchanged). Omitted on POST stores `[]`; omitted on PATCH keeps the stored set; `[]` clears it. Responses list `momentos` in enum order. Existing IBC rows were backfilled to `[ENTRADA_PATIO]`; Vistoria stays `[]` and its routes do not return the field. An inactive item cannot be added (422 `IBC_CHECKLIST_ITEM_INATIVO`), but one already in the checklist that was deactivated later may stay. Unknown item → 404 `IBC_CHECKLIST_ITEM_NOT_FOUND`; missing or non-IBC checklist → 404 `IBC_CHECKLIST_NOT_FOUND`. Deactivation is `ativo: false` (no delete).
_Avoid_: separate checklist tables for IBC, showing IBC checklists in Vistoria, adding inactive items, deleting checklists, an admin screen to invent moments

**Momento do checklist**:
When a **Checklist de IBC** runs. Optional on `ChecklistModelo.momentos`: none (**Avulso** — manual inspection only, never required), one, or many values of the fixed enum `IbcChecklistMomento`. `ENTRADA_PATIO` is Entrada no pátio (origins `RETORNO` and `TROCA`). `SAIDA_VIAGEM` is Saída de viagem (Preparação de expedição) — configurable only; it does not gate alocação or preparação. `CADASTRO` is Cadastro (novo/lote) — configurable only; create does not require it. `CONVERSAO` is Conversão / Mudança de produto — configurable only; convert does not require it. At moment X the checklists that count are those linked to the IBC, active, and whose modelo includes X. The moment is read at that instant, including while an entrada is still pending. It is not stored on `IbcInspecao` and it is not `IbcChecklistSituacao` on the vínculo or the padrão (that situation stays `ENTRADA_PATIO` and the client does not choose it).
_Avoid_: charging Saída de viagem, Cadastro or Conversão in this slice, replacing `situacao` on the link, a screen to create moments

**Vínculo de checklist**:
Link between one IBC and one **Checklist de IBC** (`IbcChecklistVinculo`: author `vinculadoPorId` → `User` + `vinculadoEm`; unique per IBC + checklist). The row also stores `situacao`. This slice only accepts `ENTRADA_PATIO`: `POST /api/ibc/:id/checklists` still receives `{ checklistModeloId }` and stores that situation; `GET` returns it beside the current fields. Existing rows were backfilled to `ENTRADA_PATIO` and no new link was created for an IBC that already existed. An IBC may have several links; the same checklist may be linked to many IBCs. `GET /api/ibc/:id/checklists` (ADMIN/ALMOX/LOGISTICA/GERENTE_DPTO; also for baixados) lists them by checklist name as `{ checklistModeloId, situacao, nome, ativo, vinculadoEm, vinculadoPor: { id, nome } }`, including checklists deactivated later. `POST` (201) and `DELETE /api/ibc/:id/checklists/:checklistModeloId` (204) are ADMIN/ALMOX only. Refusals: missing IBC (or baixado, on POST/DELETE) 404 `IBC_NOT_FOUND`; missing checklist 404 `IBC_CHECKLIST_NOT_FOUND`; `tipo = VISTORIA` 422 `IBC_CHECKLIST_TIPO_INVALIDO`; inactive 422 `IBC_CHECKLIST_INATIVO`; duplicate (including concurrent requests) 409 `IBC_CHECKLIST_JA_VINCULADO`; invalid body 400 `IBC_CHECKLIST_VINCULO_INVALID_BODY`; unlinking a missing link 404 `IBC_CHECKLIST_VINCULO_NOT_FOUND`. A link to a deactivated checklist can still be unlinked; unlinking deletes the row (no history). Linking or unlinking **never changes aptidão** (`aptidao`, `motivoInaptidao`, `primeiraInspecaoEm`). Inspeção manual reads this unit list (every active link, including Avulso). Entrada no pátio reads the same list and keeps only links whose modelo is active and includes `ENTRADA_PATIO`. Neither reads the product padrão.
_Avoid_: recalculating aptidão on link, linking VISTORIA checklists, treating the link as an Inspeção, letting the client choose a situation other than `ENTRADA_PATIO` in this slice

**Checklist de entrada**:
A **Vínculo de checklist** on an **IBC** whose **Checklist de IBC** is active and includes the moment **Entrada no pátio**. An avulso checklist, or one of another moment, is not a **Checklist de entrada**.
_Avoid_: Vistoria, any vínculo, Inspeção de IBC, Troca de IBC

**Padrão de checklist do produto**:
The Entrada no pátio checklist set of one `IbcProduto` (group or universal), stored in `IbcChecklistPadrao` (`produtoId` + `checklistModeloId` + `situacao` `ENTRADA_PATIO`, author and `vinculadoEm`; unique on those three). The same checklist may be the padrão of several products. `GET /api/ibc/produtos/:produtoId/checklists` (ADMIN/ALMOX/LOGISTICA/GERENTE_DPTO) lists them by name as `{ checklistModeloId, nome, ativo, vinculadoEm, vinculadoPor: { id, nome } }`, or `[]`. `POST` `{ checklistModeloId }` (201, ADMIN/ALMOX) and `DELETE /api/ibc/produtos/:produtoId/checklists/:checklistModeloId` (204) hard-delete the padrão and do not change unit links. Refusals, in order: role 403; invalid body 400 `IBC_CHECKLIST_PADRAO_INVALID_BODY`; missing product or non-uuid id 404 `IBC_PRODUTO_NOT_FOUND`; missing checklist 404 `IBC_CHECKLIST_NOT_FOUND`; `tipo = VISTORIA` 422 `IBC_CHECKLIST_TIPO_INVALIDO`; inactive 422 `IBC_CHECKLIST_INATIVO`; duplicate including a race 409 `IBC_CHECKLIST_PADRAO_JA_VINCULADO`; deleting a missing padrão 404 `IBC_CHECKLIST_PADRAO_NOT_FOUND`. Copying this padrão onto a new IBC is a later slice; editing the padrão does not rewrite units already born.
_Avoid_: treating the padrão as the list inspeção reads, cascading a delete onto `IbcChecklistVinculo`

**Aptidão**:
Whether the IBC may be used in circulation right now: **Apto** or **Inapto**. Inapto must surface as an alert in the IBC module (identifier visible, with reason). Reasons (`motivoInaptidao`): `DATA_LIMITE`, `INSPECAO_REPROVADA`, `AGUARDANDO_INSPECAO`. Recalculated on every Inspeção, in the same transaction:
- `DATA_LIMITE` prevails (already marked or due now): the inspeção is recorded and the IBC stays Inapto/`DATA_LIMITE`.
- Otherwise, if the latest inspeção of any **linked checklist that has been inspected** is reprovada → Inapto/`INSPECAO_REPROVADA` (blocks AlocacaoIbc with 409 `IBC_INAPTO`; an existing open alocação is kept).
- Otherwise → Apto, clearing `INSPECAO_REPROVADA` and `AGUARDANDO_INSPECAO`. A linked checklist never inspected does not block.

`GET /api/ibc/alerts` lists `{ identificador, motivo, detalhes? }`. `INSPECAO_REPROVADA` is derived from the latest reprovada inspeção per linked checklist (read in batch), so it can appear alongside `DATA_LIMITE`, and carries `detalhes: { checklists: [{ checklistModeloId, nome, mediaObtida, mediaMinima, itensAbaixoDoMinimo }] }` where `itensAbaixoDoMinimo` includes numeric items below their limit (`{ descricao, nota, notaMinima }`) and bloqueante sim/não outside expected (`{ descricao, tipo: "SIM_NAO", resposta, respostaEsperada }`), plus `alocacao?: { codCar, numPed }`. It disappears once that checklist's latest inspeção is aprovada.
_Avoid_: “qualidade” alone, hiding inaptidão only inside a detail screen, letting an approved inspeção clear `DATA_LIMITE`

**Score do fator**:
Answer to one **Item de checklist** in an Inspeção de IBC (`IbcInspecaoResposta` snapshot). Numérico: integer 0–10; sim/não: `SIM`/`NAO` with optional `observacao`. Evaluated by `avaliarInspecaoIbc` together with bloqueante sim/não rules → `APROVADA`/`REPROVADA` + `mediaObtida` (numeric non-critical average only, or null).
_Avoid_: binary aprovado/reprovado as the primary checklist result, a single score with no per-item breakdown, scores without FK to the catalog

**Inapto por data limite**:
Automatic Inapto when Data limite de uso is reached or exceeded, regardless of the latest inspection scores.
_Avoid_: treating expiry as only an informational note while still allowing circulation

**Prazo de devolução**:
The expected return date of one container that is with the Cliente: an **Empréstimo**, a **Troca futura**, or the container that stayed in a **Ciclo da troca**. Each container has its own. It starts at the **Fechar Viagem** that left that container with the client: `AlocacaoIbc.emprestimoIniciadoEm` and `emprestimoVenceEm` = start + **90** UTC days. The allocation stays open. #41 reads `emprestimoVenceEm`.
_Avoid_: Data limite de uso, one date for every container of the same client, 30 days from Fechar expedição, closing or deleting the AlocacaoIbc of a loan, Venda, a returned container whose abertura already closed

**Faixa do prazo**:
Whole UTC days from `AlocacaoIbc.emprestimoIniciadoEm` to the read clock on an Abertura. Folga is 0–29, atenção is 30–89, prazo vencido is 90 or more. A negative span counts as 0, folga. The exact 90-day instant is already prazo vencido. This is not the **Empréstimos em atraso** predicate (`emprestimoVenceEm < now`).
_Avoid_: counting from truck departure, treating day 90 as still inside the prazo, painting a clock-skewed future instant as urgent

**Preparação de expedição**:
ALMOX links Apto IBCs to the **Carga**, with no Pedido. One list of the Carga: linked containers against the expected total. Allowed only while cargo is **FECHADA** and has a **Foto de pedidos IBC**; the foto is the only source of which Pedidos are eligible and of quantidade esperada (Sapiens is not read). ABERTA → 409 `IBC_CARGA_NAO_FECHADA`; FECHADA without foto → 409 `IBC_CARGA_SEM_FOTO_EXPEDICAO`. An **IBC substituído** → 409 `IBC_SUBSTITUIDO` (there is no scan endpoint yet; the same guard is the allocation gate). Also refused: Inapto, Em viagem, Custódia no Cliente, Entrada pendente, already allocated, above the cargo total, and an IBC that fails **Compatibilidade de produto** with the Carga's eligible Pedidos. A **Pedido misto** is an alert and stays outside the total; the other Pedidos of the Carga still count. Unlink is allowed until expedição closes. Physical placement on the truck does not assign a numbered IBC to a client.
_Avoid_: a card per Pedido, choosing the Pedido on the way out, item-level linking, Custódia no Cliente, preparing on ABERTA cargo, re-reading pedidos from Sapiens after close, dropping the rest of the Carga because one Pedido is misto

**Em viagem**:
IBC custody state after **ExpedicaoIbc** is closed and before **Fechar Viagem**. The asset is on the truck, not in the yard and not yet confirmed at a Cliente. `GET /api/ibc/expedicoes/em-viagem` (ALMOX/ADMIN) lists a carga while `ExpedicaoIbc.viagemFechadaEm` is null and at least one allocated IBC is still `custodia = EM_VIAGEM`, ordered by `fechadoEm` desc.
_Avoid_: No Cliente, Em estoque / no pátio, Situação da Carga, keeping a closed trip on this list

**Relatório de Viagem**:
Paper the driver marks by hand after **ExpedicaoIbc**. `GET /api/ibc/expedicoes/:codCar/relatorio-viagem` (ADMIN/ALMOX) returns JSON only — the PDF is built in the browser and is not stored. One block per Pedido (two Pedidos of the same cliente are two blocks), ordered by the Carga's delivery order (`comparePedidosOrdemEntrega`: lowest `posCar`; null `posCar` falls back to lowest `numPed`). Each block carries cliente, `numPed`, quantidade esperada and whether the Pedido is incluso. Every block repeats the full IBC list of the Carga, ordered by `identificador`. An incluso block prints the badge **Incluso** on every line, before any mark. An empréstimo block has no modality label. Nothing is pre-marked. Each line has an empty ficou box and an empty troca box. There is no empréstimo, transbordo or retorno label. Missing carga → 404 `IBC_CARGA_NOT_FOUND`. No `ExpedicaoIbc` → 409 `IBC_EXPEDICAO_AUSENTE`. There is no MOTORISTA login.
_Avoid_: one block per cliente, a modality label on an empréstimo block, a transbordo or retorno column, pre-checking a box, filtering the list by the block's Pedido, generating or storing the PDF on the server

**Custódia no Cliente**:
`custodia = CLIENTE`. Set by **Fechar Viagem** on each IBC marked FICOU or on the `#out` of a Troca, for the Pedido pointed on the return. The client is the client of that pointed Pedido. Ficou on an incluso Pedido leaves the pool via `motivoBaixa VENDA`, with no prazo and no aviso. A **Troca realizada** or **Troca futura** `#out` on an empréstimo Pedido stays an **Abertura** (no `motivoBaixa`, 90-day prazo). Empréstimo (no `motivoBaixa`) stays in vivos WP with the 90-day prazo, and the allocation stays open. A Pedido somente incluso does not accept Troca realizada or Troca futura. Allocation and inspeção refuse `CLIENTE` with 409 `IBC_NO_CLIENTE`. Soft delete refuses `CLIENTE` and any `motivoBaixa` with 409 `IBC_BAIXA_BLOQUEADA`. When the inbound is an IBC already identified, the link stores `trocaEntradaId` on the `#out` and closes the **Abertura** of the container that came back. The `#out` stays em aberto with its own prazo. A **Troca futura** `#out` has no `#in` yet.
_Avoid_: a driver screen that scans custody, inheriting a Pedido from the way out, asking ALMOX to choose Venda vs Empréstimo, an aviso for incluso, treating `motivoBaixa` as soft delete, closing the loan allocation

**Fechar Viagem**:
ALMOX/ADMIN transcribes the paper, IBC by IBC: `FICOU`, `RETORNOU` or `TROCA`. FICOU and TROCA require an eligible Pedido of that Carga; the body does not carry a modality — it is derived from the Pedido (only incluso → Venda; only empréstimo → Empréstimo). RETORNOU stores no Pedido. Partial progress: `GET`/`PUT /api/ibc/expedicoes/:codCar/conciliacao`. An open trip returns the Carga's containers without a chosen Pedido, even when the allocation still has the outbound Pedido, plus the eligible Pedidos with quantidade esperada and quantidade já apontada (ficou + troca). The pointed Pedido is stored on the mark and on `AlocacaoIbc`. A trip already closed keeps the Pedido stored on the allocation; this contract does not rewrite it. Close: `POST /api/ibc/expedicoes/:codCar/fechar-viagem` body `{ confirmacoes?: [{ numPed }] }`, one transaction, a destino on every container. FICOU or TROCA without an eligible Pedido refuses the close (`422 IBC_CONCILIACAO_PEDIDO`). Per Pedido, when apontada (ficou + troca) differs from esperada, the close is accepted only when that `numPed` is listed in `confirmacoes`; without it the close is refused with `409 IBC_DIVERGENCIA_PEDIDO` and `{ divergencias: [{ numPed, quantidadeEsperada, quantidadeApontada }] }`. A Pedido that already matches does not need a confirmation, and confirming one Pedido does not drop the others. The body does not write to Sapiens. A trip already closed (`viagemFechadaEm` set) is refused with `409 IBC_VIAGEM_JA_FECHADA` and is not rewritten. `RETORNOU` calls `AbrirEntradaPatio` (`origem RETORNO`), sets `AlocacaoIbc.encerradaEm` and leaves no cliente. FICOU on an incluso Pedido sets `custodia CLIENTE` and `motivoBaixa VENDA`, with no prazo and no aviso. FICOU on an empréstimo Pedido sets `custodia CLIENTE` and the 90-day loan from the close (UTC); the allocation stays open and the aviso uses that Pedido. A **Troca realizada** or **Troca futura** `#out` on an empréstimo Pedido sets `custodia CLIENTE`, no `motivoBaixa`, and the 90-day loan from the close. A Pedido somente incluso recusa Troca realizada e Troca futura (`422 IBC_INCLUSO_SEM_TROCA`). A **Troca realizada** linked to an identified inbound closes the **Abertura** of the container that came back and leaves the `#out` em aberto. A **Troca futura** `#out` on an empréstimo Pedido sets `custodia CLIENTE`, no `motivoBaixa`, and the 90-day loan from the close. A **Pedido misto** is not eligible. `PUT` conciliation also stores `chegaramAMais` on `ExpedicaoIbc` (absent → 0). On close, an identified inbound is linked to the container that left. The one that stays with the Cliente is the **Abertura** (**Ciclo da troca**): one **Saldo** debt, 90 days, abated only when that same container comes back on a later troca. The one that came back is not left em aberto. An inbound that is not identified makes the one that stayed a **Troca futura**, with or without a container on the truck. A container already at the yard without an identificador also leaves a **Stage de troca** on that carga; cadastro there chooses the grupo, may be **Não homologado**, and does not abate the one that stayed. On a Pedido somente incluso, that return without an identificador uses the same stage and does not open a troca debt: the outbound leaves as Venda, with no prazo and no Entrada no pátio. Nothing on the truck leaves no stage. **Chegaram a mais** does none of this. Legacy trips that already called `POST .../conciliacao/trocas` still open the `#in` via `AbrirEntradaPatio` (`origem TROCA`) and store `trocaEntradaId` on the `#out`. Who/when: `ExpedicaoIbc.viagemFechadaPorId` / `viagemFechadaEm`. Outbox `ViagemIbcFechada` (`aggregateType ExpedicaoIbc`, payload includes `ficaram`) is the hook for the aviso — the consumer is not this feature and keeps only empréstimos. Role is enforced in the use case: 403 `IBC_VIAGEM_FORBIDDEN`. Also 404 `IBC_CARGA_NOT_FOUND`, 409 `IBC_EXPEDICAO_AUSENTE`, 409 `IBC_VIAGEM_INCOMPLETA`, 409 `IBC_DIVERGENCIA_PEDIDO`, 409 `IBC_CONCILIACAO_FORA_DA_VIAGEM`, 422 `IBC_CONCILIACAO_MODALIDADE` when the body sends a modality, 422 `IBC_CONCILIACAO_PEDIDO` when ficou or troca has no eligible Pedido or retornou carries one, 409 `IBC_TROCA_JA_VINCULADA`, 409 `IBC_TROCA_DESTINO`, 422 `IBC_INCLUSO_SEM_TROCA` when a Pedido somente incluso is marked Troca realizada or Troca futura.
_Avoid_: choosing Venda or Empréstimo on the screen, pre-selecting a Pedido from the way out, a paper count per cliente as the divergence rule, implementing the aviso consumer here, deleting the allocation to free `ibcId`, setting `baixadoEm` for Venda or Troca

**Reabrir viagem**:
Reabrir viagem is the undo of Fechar viagem while every entrada of that close is still pending, no **Chegaram a mais** place of that viagem has been cadastrado as a new IBC, and every inspeção of that close has been cancelled (or was never recorded). An entrada born from the card (`origem CHEGARAM_A_MAIS`, linked by `EntradaChegaramAMais.entradaPatioIbcId`) is part of that close; a concluded one blocks with `409 IBC_REABERTURA_ENTRADA_CONCLUIDA`. A recorded inspeção of that close blocks with `409 IBC_REABERTURA_INSPECAO_NAO_CANCELADA`. It restores the Chegaram a mais quantity to the open trip and removes the anonymous places still untouched. A pending entrada of an **Abertura** or **Venda** point on a card of this close is removed in the same undo: the container returns to the custody it had before that entrada (cliente for Abertura, baixa Venda for Venda), the card is removed with the other cards of the close, and the `CREDITO_RETORNO` or `CREDITO_CONTAINER` that point wrote is reversed. A credit from another expedição stays. The container is not left in `ENTRADA` without an entrada. It is not a new custody and it does not rewrite Sapiens. ADMIN and GERENTE_DPTO may call it. The conciliação marks stay. Concluding an entrada, or cadastrating a new IBC on a Chegaram a mais place, blocks it (`409 IBC_REABERTURA_CHEGARAM_A_MAIS_CADASTRADO`). Cancelar inspeção e entrada is `POST /api/ibc/expedicoes/:codCar/cancelar-inspecao-entrada` with `{ confirmado: true }` (double confirmation in the UI). Missing or false confirmation is `400 IBC_CANCELAR_INSPECAO_ENTRADA_CONFIRMACAO` before any write. ADMIN and GERENTE_DPTO only — ALMOX is `403 IBC_CANCELAR_INSPECAO_ENTRADA_FORBIDDEN`. It undoes the inspeção and the entrada of this close, including the card's entrada, and returns a concluded Chegaram a mais IBC to Entrada the same way as Retornou — not as Troca. It does not reopen the trip by itself: `viagemFechadaEm` stays, the carga does not return to Em viagem, and the quantity is not restored by this command. It does not delete Crédito de container or `CREDITO_RETORNO`. After that cancel, Reabrir viagem may run again, unless a Chegaram a mais card already cadastrated a new IBC.
_Avoid_: reopening one container and leaving the viagem closed, rewriting the marks, treating it as a new kanban column, reopening after a concluded entrada without that cancel, treating cancel as the reopen itself, ALMOX cancelling inspeção or entrada

**Entrada no pátio**:
Etapa própria antes do IBC voltar ao estoque do pátio. `AbrirEntradaPatio` abre um `EntradaPatioIbc` pendente (`origem` `RETORNO` ou `TROCA`) e aceita a transação do chamador — a #38 usa o mesmo use case, dentro da transação dela, para IBCs com destino RETORNOU e para o `#in` da Troca. `RETORNO` exige custódia `EM_VIAGEM`. `TROCA` exige `aquisicao` ou `tipoCadastro` `TROCA` e custódia `PATIO` (recém-cadastrado). A abertura muda a custódia para `ENTRADA`: o IBC sai da lista do pool e a alocação recusa com 409 `IBC_ENTRADA_PENDENTE`. Aptidão fica Inapto `AGUARDANDO_INSPECAO`, salvo `DATA_LIMITE` já vigente. Inspeções feitas com a entrada aberta ligam-se a ela (`IbcInspecao.entradaPatioId`). Concluir exige ≥1 checklist **vinculado, ativo e com `ENTRADA_PATIO`** e uma inspeção dessa entrada para cada um; a custódia volta a `PATIO` — todas essas aprovadas → Apto; alguma reprovada → Inapto `INSPECAO_REPROVADA`; `DATA_LIMITE` prevalece. Aptidão na conclusão ignora inspeções de checklists sem `ENTRADA_PATIO`. O momento é lido na conclusão (mudança com a entrada ainda pendente vale). Papel ADMIN/ALMOX no use case. `POST /api/ibc/:id/entrada-patio` `{ origem }` abre (201). `GET /api/ibc/entradas-patio` lista as pendentes, mais antigas primeiro, com cada checklist de entrada e se já há inspeção desta entrada. `POST /api/ibc/:id/entrada-patio/concluir` conclui (200) e devolve custódia `PATIO` mais a aptidão. Vínculo inativo, avulso ou de outro momento não bloqueia e não aparece na fila. Inspeção anterior à abertura não conta — a #272 grava `entradaPatioId` na transação da inspeção enquanto a entrada está pendente. Várias inspeções do mesmo checklist: vale a mais recente desta entrada. O drawer aberto por essa fila oferece só esses checklists; a inspeção aberta no cadastro continua listando todo vínculo ativo. Recusas da abertura: papel 403 `IBC_ENTRADA_FORBIDDEN`; corpo inválido 400 `IBC_ENTRADA_INVALID_BODY`; ausente ou baixado 404 `IBC_NOT_FOUND`; já pendente 409 `IBC_ENTRADA_JA_ABERTA`; retorno fora de Em viagem 409 `IBC_NAO_EM_VIAGEM`; ativo que não é Troca 422 `IBC_ENTRADA_NAO_E_TROCA`; Troca fora do pátio 409 `IBC_ENTRADA_CUSTODIA_INVALIDA`. Recusas da conclusão: sem pendente 404 `IBC_ENTRADA_NAO_ENCONTRADA`; nenhum checklist de entrada 422 `IBC_ENTRADA_SEM_CHECKLIST`; checklist de entrada sem inspeção desta entrada 422 `IBC_ENTRADA_INSPECAO_PENDENTE`. Checklist sem `ENTRADA_PATIO` não causa `IBC_ENTRADA_INSPECAO_PENDENTE`.
_Avoid_: Custódia no Cliente, devolver ao pátio sem inspeção, tratar o `#in` da Troca como Apto, abrir a entrada da Troca antes do Fechar Viagem

**Pedido com IBC**:
A Pedido with at least one valid container line (`CODIGO_EMBALAGEM = 251001` and valid count calculation). Eligible ones (not **Pedido misto**, not **Pedido IBC inválido**) feed the Carga total, the Relatório blocks and the return pick-list.
_Avoid_: showing every Pedido of the Cliente, using product quantity alone to detect packaging type

**Quantidade esperada de IBC**:
Backend-computed container target for a Pedido: for each 251001 line, `QUANTIDADE_PEDIDO / VOLUME_EMBALAGEM`, then sum. Also split into **quantidadeEsperadaVenda** (INCLUSO = S) and **quantidadeEsperadaEmprestimo** (otherwise). Allocation / Fechar expedição use the **sum of eligible Pedidos**. A **Pedido misto** stays outside that sum.
_Avoid_: computing in SQL for all pedidos, QUANTIDADE_EMBALAGEM, reading count from code 251001, silent rounding, capping each Pedido on the way out

**Pedido IBC inválido**:
A Pedido with a 251001 line where VOLUME_EMBALAGEM ≤ 0 or the division is not an integer. Outside the cargo total; ALMOX sees an alert; other Pedidos on the Carga proceed.
_Avoid_: dropping the bad line and summing the rest, failing the whole Carga

**Pedido misto**:
A Pedido on the foto whose container lines carry both an incluso quota and an empréstimo quota (venda and empréstimo expected quantities both above zero). Refused for the cargo total and for the return pick-list. It does not drop the other Pedidos of the Carga.
_Avoid_: splitting one Pedido across both modalities, failing the whole Carga, treating it as Pedido IBC inválido

**Foto de pedidos IBC (CargaPedidoIbc)**:
Frozen record, one row per Pedido with the 251001 signal (valid or **Pedido IBC inválido**), written in the **same transaction** as Fechar Carga from the pedidos that close already reads from Sapiens. Stores `numPed`, `codCli`, `cliente`, quantidade esperada (total, venda, empréstimo), `ibcInvalido` (quantities 0), `gruposCodigo` (the Grupos de produto of the Pedido's 251001 lines only — 251001 is the packaging of the product line itself, not a separate item; source of **Compatibilidade de produto**) and `posCar` (delivery order of the Pedido in the Carga, from Sapiens `usu_poscar`; null when Sapiens has none (NULL or 0) and in fotos recorded before the column existed — used by the Relatório de Viagem to order the blocks, one per Pedido). Unique per Carga + Pedido. Pedidos without 251001 are not recorded; a Carga without IBC has no foto. No backfill for cargas closed before the table existed.
_Avoid_: re-reading Sapiens after close to decide IBC eligibility (sitped changes on invoicing), blocking Fechar Carga because of a Pedido IBC inválido, one row per item line

**Quantidade realizada de IBC**:
How many IBCs were pointed to that Pedido on the return (ficou + troca, **Troca futura** included). Compared with Quantidade esperada; a difference closes only with an explicit confirmation for that Pedido. The **Saldo** debt does not block **Fechar Viagem**.
_Avoid_: treating AlocacaoIbc counts as Custódia no Cliente, holding the trip open because a Troca futura is still em aberto, QR scans by the driver as the system record

**INCLUSO → modalidade**:
On container lines only: `"S"` → **Incluso**, derived as Venda on the return; anything else → **Empréstimo**. The modality comes from the Pedido pointed on the return. It is not chosen on the way out and it is not sent in the conciliation body. A Pedido somente incluso (INCLUSO = S, sem cota de empréstimo) não aceita Troca: nem Troca realizada nem Troca futura. Os destinos são Ficou (Venda: sai do pool, sem dívida, sem prazo, sem Entrada no pátio) e o retorno no caminhão como container novo sem identificador, que usa o **Stage de troca** e não gera dívida de troca. RETORNOU do mesmo IBC continua. Empréstimo continua podendo Troca. A Pedido that is both is a **Pedido misto** and is refused.
_Avoid_: asking ALMOX or the driver to pick Venda vs Empréstimo, applying the split as an outbound link per Pedido, conflating INCLUSO=N with Troca, marking Troca on a Pedido somente incluso

**Aquisição do IBC**:
How this asset entered the company pool: **compra** or **troca**. Set at cadastro. Inbound units that arrive without QR after a trip are registered by the patio operator as new IBCs with Aquisição = troca (Troca de IBC), not treated as anonymous stock.
_Avoid_: leaving pool origin blank, calling every inbound empty an Empréstimo return of a known IBC

**Pendente de retorno**:
An IBC from this Carga/trip that was confirmed in Custódia no Cliente and has not returned with a company QR. Default pick-list when linking a Troca de IBC (#out → #in). Older Empréstimos at the same Cliente are a secondary path, not the default.
_Avoid_: free search across the whole pool as the primary Troca UI, linking a return to an IBC still in the yard

**Grupo de produto**:
The product of a container is a Sapiens **grupo** (`poolbi.dbo.grppro`: `codpro` → `codgrp`/`desgrp`), read from the nightly-synced `produto_grupo_map` (03:00, atomic swap — never a FK target). All `codPro` of a grupo share its container. WorkaPool never creates or renames a grupo.
_Avoid_: a free-typed product list, one config per `codPro`, a second sync just for IBC

**Configuração de produto (Produto para Container)**:
`IbcProduto` is the local config of one Grupo de produto: `grupoCodigo` (unique, no FK), **sigla** (1–2 letters A–Z, unique) and **cor da placa** (`corHex`), plus one `universal` row with only a cor. Each cor is unique across configs, universal included (409 `IBC_PRODUTO_COR_EM_USO`). A grupo is configured when it has sigla and cor; only configured grupos are offered when registering a container. Sigla and cor are frozen once any IBC uses the config, baixados and substituídos included (409 `IBC_PRODUTO_CONFIG_EM_USO`). Edited by ADMIN/ALMOX. A config whose grupo left the catalog stays, with its IBCs, flagged `encontradoNoSapiens: false` and hidden from new cadastros.
_Avoid_: recoloring or re-lettering a config in use, deleting a config because the grupo left Sapiens, hardcoding product prefixes

**Placa**:
The physical identification plate on the container: the **Identificador do IBC** printed in the **cor da placa** of its configuração (universal cor for the Container universal, neutral for legacy without product). It is not a separate record. A new identificador means a new plate.
_Avoid_: a plate table or plate stock with its own numbering, a plate color that differs from the configuração

**Homologado (HM) / Não homologado (NH)**:
HM serves exactly one Grupo de produto for its whole life: grupo required, product never changed. NH may have a grupo or be a **Container universal**. NH never becomes HM again.
_Avoid_: changing the product of an HM, re-homologating an NH

**Container universal**:
An NH with no grupo, washed between uses; compatible with any Pedido. Identificador prefixo `NH` with no sigla (`NH00001`); plate in the universal cor.
_Avoid_: an HM without product (that is legacy only), treating universal as "sem produto" legacy

**Identificador do IBC (prefixo + sequencial)**:
`prefixo` + 5-digit zero-padded `sequencial`. Prefixo = `HM` + sigla (homologado), `NH` + sigla (não homologado with grupo) or `NH` (universal); e.g. Soda (S) → `HMS00001` / `NHS00001`, universal → `NH00001`. `(prefixo, sequencial)` and `identificador` are unique; the next sequencial is the max of that exact prefixo + 1, allocated under a per-prefix lock. Baixa does not free a sequencial. Legacy `HM####` (4 digits, no product) and already stored `NHM…` keep their identifiers.
_Avoid_: deriving the next code by `startsWith` on the identifier (HMS ≠ HMSO, NH ≠ NHS), reusing sequenciais, generating new `NHM` prefixos

**Conversão para não homologado**:
Manual, confirmed action that never edits the source IBC. The operator chooses the destination: keep the grupo (HMS → NHS) or universal (NH). Creates a new IBC with the next sequencial of the destination prefixo (so a new Placa), links the source via `convertedToContainerId` and records an `IbcConversionHistory` event (`conversion`) with actor, optional observação and a plate snapshot (`identificadorAnterior`, `corAnterior`, `identificadorNovo`, `corNova`). Legacy `HM####` converts the same way.
_Avoid_: editing homologação in place, keeping the source sequencial, automatic expiry-driven conversion (out of scope)

**Mudança de produto**:
NH only (an HM is refused with 409 `IBC_HOMOLOGADO_PRODUTO_FIXO`). Same lineage mechanics and plate snapshot as Conversão: universal → grupo, grupo → grupo (NHS → NHA) or grupo → universal; history event `product_change`. Never produces an HM.
_Avoid_: patching `produtoId` on the existing IBC, changing the product of an HM

**Compatibilidade de produto**:
An IBC is compatible with a set of grupos when it is a Container universal or its grupo is in the set (`isIbcCompativelComGrupos`). Legacy `HM####` is never compatible until converted to NH. On the way out, the set is the union of `gruposCodigo` of the eligible Pedidos on the Foto de pedidos IBC, dropping any grupo that has no configuração. Each such Pedido raises one aviso `IBC_PEDIDO_GRUPO_SEM_CONFIG` on the preparação detail and on the allocation result, and only a universal serves that grupo; the rest of the Carga still allocates. Incompatible allocation is 409 `IBC_PRODUTO_INCOMPATIVEL` with `{ identificador, grupoContainer, gruposPermitidos }`. On the return, ficou or troca checks the same rule against the grupos of the pointed Pedido; Fechar Viagem repeats it before writing. RETORNOU has no Pedido and is not checked. Fechar expedição still counts only the Carga total, not per grupo.
_Avoid_: checking only on one side, counting per grupo at Fechar expedição, letting a cloro container into a soda Carga

A source with `convertedToContainerId` already set cannot be converted nor have its product changed again (409 `IBC_JA_SUBSTITUIDO`); further changes start from the replacement IBC. The link is set only while the source is still free, so concurrent requests produce a single replacement.

**IBC substituído**:
Source IBC of a Conversão or Mudança de produto: `convertedToContainerId` is set and `baixadoEm` stays null. The row is not edited and is not given baixa — substituição is not baixa. It drops out of the active pool (`listActiveIbcs`, `listIbcs` without baixados, alertas, pool padrão) and out of vivos WP (`countVivosWp`). `GET /api/ibc?incluirBaixados=true` still returns it so the audit list can mark it Substituído. `GET /api/ibc/:id/historico` stays available from the source. Allocating it returns 409 `IBC_SUBSTITUIDO`. The product-abbreviation freeze still counts it (`IbcProduto` usage), because baixa is what does not free a sequencial and the stored prefixo is never recalculated.
_Avoid_: automatic baixa on conversion, treating substituição as baixa, keeping the source on active lists or in vivos WP

**Histórico de conversões**:
Audit trail of structural changes (`from` → `to`, tipo, observação, actor, date), queryable from either end via `GET /api/ibc/:id/historico`.
_Avoid_: mixing with inspeção or custódia history

**Cadastro em lote**:
Purchase batch: operator provides N, one shared `dataLimite`, optional NF trace and the Produto; system creates N Novo IBCs (COMPRA / PATIO / Apto + Sem inspeção) with consecutive sequenciais of the product prefixo in one transaction. Soft-warns when vivos+N > ERP saldo for codpro 251001; never hard-blocks. Vivos excludes baixados and IBCs substituídos.
_Avoid_: troca/return batch, hard cap vs ERP, ERP stock write-back

**Saldo ERP IBC (codpro 251001)**:
Read-only Sapiens stock of product-container via `e210est.qtdest` (`SUM` for company). Port returns available quantity or unavailable. Distinct from packaging-line `CODIGO_EMBALAGEM` math on pedidos.
_Avoid_: treating packaging expected count as fiscal saldo, writing stock to ERP

**Aguardando inspeção**:
Aptidão Inapto (`motivoInaptidao = AGUARDANDO_INSPECAO`) enquanto a Entrada no pátio está pendente, e também no `#in` da Troca assim que ele é cadastrado (ainda no pátio, para não voltar à alocação). O cadastro Novo não grava esse motivo (#271). Não libera Preparação de expedição. Sai na conclusão da entrada (Apto, ou substituído por `INSPECAO_REPROVADA` / `DATA_LIMITE`). Uma inspeção gravada no meio da entrada pode recalcular a aptidão (#272); a custódia `ENTRADA` é o que mantém o IBC fora do pool e da alocação até concluir. O outbound substituído numa Troca deixa o pool da empresa.
_Avoid_: usar no cadastro Novo, tratar retorno “conhecido bom” como Apto, manter o IBC Em viagem depois de abrir a entrada

**Sem inspeção**:
Non-blocking alert (`SEM_INSPECAO`) for an IBC that was never inspected (`primeiraInspecaoEm` null). Every cadastro (unitário and lote) starts this way; the IBC is Apto and can be allocated. The alert clears only on the first **aprovada** Inspeção (`primeiraInspecaoEm` is set then; a reprovada one does not set it). Independent of aptidão: an expired IBC can show both `DATA_LIMITE` and `SEM_INSPECAO`. Conversão and Mudança de produto inherit it from the source.
_Avoid_: treating it as Inapto, blocking AlocacaoIbc because of it, deriving it from `motivoInaptidao`

**Aviso ao Representante**:
In-app notice after **Fechar Viagem**, one row per viagem + pedido (`AvisoRepresentanteIbc`, unique `expedicaoIbcId` + `numPed`). Consumer `IBC_AVISO_REPRESENTANTE` reads outbox `ViagemIbcFechada` (routing key `viagem.ibc.fechada`). It groups empréstimo `ficaram` by the Pedido pointed on the return. Incluso does not generate a notice. It takes `codRep` from that Pedido on the frozen `CargasFechadas.pedidos` of the expedição's carga (Sapiens is not read again), and copies `AlocacaoIbc.emprestimoVenceEm` already stored — the 90 days are not recomputed. A pedido with no valid `codRep` is skipped and logged (`numPed`); the other pedidos of the same event are still saved. `ProcessedEvent` (`consumerName` + `eventId`) is inserted in the **same** transaction, **after** the avisos, so a failed insert is retried. A replay does not create a second card. The consumer only inserts those two tables. Out of this notice: e-mail, WhatsApp, SSE, the overdue panel (#41), and the custody buckets (#119).
_Avoid_: generating the notice inside Fechar Viagem, changing custódia, `motivoBaixa` or allocation closure, recomputing the return date, treating Troca as an aviso, deleting the aviso when the IBC later returns

**Alerta de pedido com abertura**:
In-app notice on the home page, one per Cliente per Carga, when **Fechar Carga** includes a container Pedido (Venda or Empréstimo, misto included) for a Cliente who already had an Abertura. Consumer `IBC_ALERTA_PEDIDO_ABERTURA` reads the existing Carga-fechada outbox (`CARGA_FECHADA`, routing key `carga.fechada`) after the foto exists — not inside Fechar Carga, and Sapiens is not read again. A foto Pedido counts when `quantidadeEsperadaTotal > 0`; a Pedido IBC inválido does not. An Abertura counts when `emprestimoIniciadoEm` is before `Cargas.closedAt` and `encerradaEm` was not already set before that close. Em viagem does not. `codRep` comes from frozen `CargasFechadas.pedidos` via `resolverCodRepPedidoFechado`, not from the foto row. The text is a snapshot (cliente, codCar, new Pedidos with numPed and codRep, prior Aberturas grouped by codRep with a quantity) and later custody changes do not rewrite it. Recipients are snapshotted at creation: every active VENDAS user whose codRep is a new Pedido’s or a prior Abertura’s, every GERENTE_DPTO and every ADMIN. ALMOX and LOGISTICA are not recipients. A person who qualifies twice gets one copy. A user created afterwards does not inherit it. Each user dismisses only their own copy; dismissal does not wait for the container to return and does not write **Saldo por vendedor**. A later Carga for the same Cliente is a new alert. Distinct from **Aviso ao Representante**, which is born at Fechar Viagem.
_Avoid_: generating it inside Fechar Carga, calling Sapiens again, reusing `IBC_SSE` or `IbcEventConsumer`, notifying ALMOX or LOGISTICA, clearing the alert when the container returns, writing `IbcSaldoLancamento`, e-mail, WhatsApp or push

**Conciliação ERP**:
Read-only report of Sapiens fiscal saldo (`codpro` 251001, `e210est.qtdest`) against WorkaPool custody. Distinct from **Fechar Viagem**, which transcribes the paper checklist (`ConciliacaoViagemIbc`). The source is `Ibc` plus the open `AlocacaoIbc` (cliente, pedido and stored `emprestimoVenceEm` via `CargaPedidoIbc`). It is not `AvisoRepresentanteIbc`.

One IBC falls in exactly one lifecycle bucket, in this order: **Baixados** (`baixadoEm` set — avaria/descarte is not a new `motivoBaixa`), **Substituídos** (`convertedToContainerId`; not baixa), **Vendidos** (`motivoBaixa = VENDA`), **Troca** (`motivoBaixa = TROCA`, the `#out` only; the `#in` stays in its custody bucket and the pair is `#out.identificador` + `#out.trocaEntrada.identificador`), **Em viagem**, **Entrada no pátio** (`custodia = ENTRADA`), **No cliente** (empréstimo: `CLIENTE` and no `motivoBaixa`), **Pátio** (includes a troca `#in` whose entrada already finished).

`vivosWp = pátio + em viagem + entrada + no cliente` — the same population as `countVivosWp()` (no soft delete, no `motivoBaixa`, no substituído). Vendidos, Troca `#out`, Baixados and Substituídos are listed with a count and `entraNaSoma: false`. `residual = saldoErp.quantity - vivosWp` when the saldo is available; it may be negative and `qtdest` is not rounded. When the saldo is unavailable, `residual` is null (unavailable is not zero).

**Serial sem NF** is an orthogonal cut and does not add into the sum again: `aquisicao = COMPRA`, still vivo, and (`loteId` null or `numeroNf` null). The IBC stays in its custody bucket. **NF sem serializar** has no declared quantity on `IbcLote` (only `numeroNf`), so that cut is `status: "indisponivel"` and `count: null`. The "comprei e não cadastrei" gap is the residual. An empréstimo row carries `cliente`, `pedido` (`numPed`) and the stored `emprestimoVenceEm`; this report does not derive “atrasado” (#41). VENDAS cannot read it.
_Avoid_: Fechar Viagem conciliation, using `AvisoRepresentanteIbc` as the source, summing vendidos/troca/baixados/substituídos into vivos, clamping the residual at zero, inventing an NF quantity or a baixa enum, an overdue flag

**Empréstimos em atraso**:
Read-only list of **Empréstimo** rows whose **Prazo de devolução** is already past and the IBC is still in **Custódia no Cliente**. At instant `now`, every condition holds: `Ibc.custodia = CLIENTE`, `motivoBaixa` null (Venda stays out; a **Troca realizada** `#out` and a **Troca futura** `#out` stay in), `baixadoEm` null, `convertedToContainerId` null, and the latest open `AlocacaoIbc` (`encerradaEm` null, `alocadoEm` desc) that has `emprestimoVenceEm` satisfies `emprestimoVenceEm < now` (the exact instant is not overdue). Cliente, `codCli` and `numPed` come from `CargaPedidoIbc` of the same carga and pedido; a missing foto keeps the row and leaves cliente null. `codCar` comes from `Cargas`. `codRep` comes from `resolverCodRepPedidoFechado` on the latest `CargasFechadas` of that carga (`createdAt` desc); a missing `codRep` does not drop the row. ADMIN, LOGISTICA and GERENTE_DPTO see every row. VENDAS sees only the JWT `codRep`; absent, non-integer or ≤ 0 yields an empty list (`999` is that representative, not a wildcard). ALMOX, USER and MOTORISTA are refused with 403 `IBC_EMPRESTIMO_ATRASADO_FORBIDDEN`. Order is `emprestimoVenceEm` ascending, then `identificador`. The stored date is not recomputed (still 90 UTC days from **Fechar Viagem**). This list is not **Aviso ao Representante** and does not add an overdue flag to **Conciliação ERP**.
_Avoid_: a 30-day recut, editing `emprestimoVenceEm`, a devolution screen, e-mail/WhatsApp/SSE, pagination

**Saldo por vendedor**:
Quantity ledger of IBCs owed by a representative (`IbcSaldoLancamento`), not money and not a live projection of `custodia = CLIENTE`. A `DIVIDA` of +1 is written in the **same transaction** as **Fechar Viagem** for Ficou in empréstimo and for every **Troca futura** or **Troca realizada** `#out` on an empréstimo Pedido. A Pedido somente incluso does not accept those destinations and does not write a troca debt. A **Troca realizada** linked to an identified inbound closes the **Abertura** of the container that came back (`CREDITO_RETORNO`) and leaves the `#out` em aberto. A former **Venda** that comes back as **Chegaram a mais** is a `CREDITO_CONTAINER` for the representative of that saída and does not change the open balance. Venda (`motivoBaixa = VENDA`) and `RETORNOU` write nothing. `codRep` is copied from the frozen `CargasFechadas.pedidos` via `resolverCodRepPedidoFechado`; a Pedido without a valid `codRep` still gets the row, with `codRep` null, shown only on the full list as **Sem representante**. Trips already closed are not backfilled. **Entrada no pátio** does not write a credit. `CREDITO_RETORNO` (−1, one per open debt), `ABATIMENTO` (negative quantity on a representative + client, not above that client's balance) and `AJUSTE` (non-zero signed quantity, `codRep` required) are manual, with `actorId` and a required motivo. Only ADMIN, ALMOX and GERENTE_DPTO post them (`403 IBC_SALDO_FORBIDDEN`). Reading: those three plus LOGISTICA see every row; VENDAS sees only the JWT `codRep` (`999` is that representative). The balance is the sum of `quantidade`.
_Avoid_: backfill, a credit when the yard receives the container, automatic abatimento, treating this ledger as the ERP saldo or as **Conciliação ERP**
