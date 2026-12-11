# Order Loss

Track commercial negotiation on a Pedido and record when that negotiation is lost — always with a Motivo de Perda.

## Language

**Negociação**:
The commercial follow-up of a Pedido in the app (em negociação → ganho / perdido / cancelado). Identified by the Pedido number.
_Avoid_: Pedido (the ERP order alone), Ordem de Serviço, Carga, Order (English code name in speech)

**Status da Negociação**:
NEGOTIATING (em negociação), LOST (perdido), WON (ganho), CANCELLED (cancelado).
_Avoid_: Situação da Carga, sitped, sitcar

**Pedido perdido**:
A Pedido whose negotiation was lost and therefore requires a Motivo de Perda. Same idea in speech: **venda perdida**, **negociação perdida**.
_Avoid_: Pedido Fechado, Carga Fechada, treating “perdido” as only an ERP flag without the justification

**Motivo de Perda**:
Catalog item with `nome` and `ativo`. ADMIN and GERENTE_DPTO manage it. Frete, Preço, Margem, Estoque, and Outro are seeded active names. A lost Negociação still stores its justificativa with the `LossReasonCode` enum until that link is replaced.
_Avoid_: treating the catalog row as the free-text justificativa; treating Frete as freight calculation

**Frete**:
A seeded Motivo de Perda name (loss attributed to freight cost), and still one of the justificativa codes until the enum is removed. The old frete cost-calculation feature is discontinued.
_Avoid_: cálculo de frete, rota base, caminhão (catálogo descontinuado)

**Justificativa**:
Free text recorded on the lost Negociação (`LossReason.description`), together with the current code enum. It is not the catalog.
