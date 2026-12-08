# Cargo

Assemble truck loads from Pedidos Fechados, keep weight coherent, and close the load when shipping is ready.

## Language

**Carga**:
A load being assembled for a destination: max weight, departure forecast, and a situation lifecycle. Identified by codCar. Pedidos are allocated into it.
_Avoid_: Viagem, Ordem, Pedido, Rota

**codCar**:
The business number of a Carga. What people mean when they say “carga 1234”.
_Avoid_: id interno da carga

**Situação da Carga**:
Lifecycle of the load: ABERTA → SOLICITADA → FECHADA, or CANCELADA / ENTREGUE.
_Avoid_: sitped, sitcar, status de Negociação

**Fechar Carga**:
Finalize an open load after each allocated Pedido has a valid shipping entry in Sapiens; produces a snapshot of what went on the load. **Requires `CargaDespacho`**: one active truck (`Trucks`) — mandatory in v1. Motorista is not part of close (#89). The same transaction also writes the **Foto de pedidos IBC** (`CargaPedidoIbc`, see ibc `CONTEXT.md`) for Pedidos with 251001, using the pedidos already read for close — no extra Sapiens query; if the close fails, neither the Carga nor the foto is saved.
_Avoid_: “fechar pedido” when you mean marking a Pedido Fechado; confusing with Pedido Fechado; closing without truck; requiring motorista on close

**CargaDespacho**:
Dispatch record created when a Carga is closed: links cargo to one truck. Stored in an intermediate table (not inline on `Cargas`) for future extensibility. 1:1 per cargo. No motoristaId.
_Avoid_: Caminhao (deprecated), multiple trucks per cargo in v1, motorista obrigatório no close

**Carga Fechada**:
The frozen snapshot of pedidos that were on a Carga at close time.
_Avoid_: Pedido Fechado

**Pedido Fechado**:
A Pedido eligible to be integrated into a Carga. May already be on a Carga or still solto.
_Avoid_: Carga Fechada, Pedido perdido, Pedido aberto (ambiguous)

**Pedido solto**:
A Pedido Fechado not yet allocated to any Carga (no codCar).
_Avoid_: Pedido aberto, Pedido sem carga (when you mean a different ERP situation)

**posCar**:
The position of a Pedido inside its Carga.
_Avoid_: ordem de serviço, prioridade de OS

**sitcar**:
ERP field for the Pedido’s situation *inside* a Carga. Distinct from Situação da Carga and from sitped.
_Avoid_: Situação da Carga, Situação do Pedido

**Histórico de Peso**:
Record of a Pedido’s weight while it belongs to cargas; used to detect weight changes that threaten load integrity.
_Avoid_: Motivo de Perda Frete

**Watchdog**:
Background process that rechecks weights on open cargas and may remove or reposition pedidos. Operational mechanism, not a domain entity people talk about as cargo.
_Avoid_: treating Watchdog as a kind of Carga or Pedido

## Gestão de Cargas

A linguagem acima continua valendo. Aqui fica o que cada coisa é na Gestão de Cargas, e o que um pedido de filtro, ícone ou layout não pode mudar. Sapiens continua a verdade comercial do Pedido. Criar Carga não aloca Pedido e não grava pedido no Sapiens.

**Carga**:
Carga em montagem: destino, peso máximo, previsão de saída e situação, identificada por codCar. Pedido entra nela depois, por alocação.
_Não mexer_: fazer a Carga nascer com pedido.

**Pedido na carga**:
Pedido Fechado já alocado a uma Carga (tem codCar). A posição dele na Carga é a posCar.
_Não mexer_: chamar de Pedido solto ou de Carga Fechada.

**Pedido solto**:
Pedido Fechado ainda sem Carga (sem codCar). Fica na lista de pedidos, fora das cargas.
_Não mexer_: tratar Carga sem pedido como Pedido solto. Carga sem pedido continua sendo Carga.

**Criação de carga**:
`NovaCargaModal` grava com `POST /api/cargo`. No sucesso, `onCreated` devolve a carga criada e a Gestão de Cargas inclui essa carga com `pedidos` vazio. Carga nova entra sem pedidos e tem que aparecer.
_Não mexer_: modal, `onCreated`, POST e persistência da carga. Pedido de filtro, ícone ou layout não altera criação, modal, API nem persistência.

**Busca da Gestão de Cargas**:
Filtro por número do pedido ou nome do cliente, na mesma caixa da lista de pedidos. Texto vazio, só espaço ou só pontuação não restringe: mostra todas as cargas, inclusive as sem pedido, e não esconde pedido. A carga fica de fora só quando o texto digitado não combina com nenhum pedido dela. Se algum pedido combina, a carga permanece e a lista mostra só esses pedidos. A busca não grava e não altera a carga recebida.
_Não mexer_: esconder carga sem pedido quando a busca está vazia, em branco ou só com pontuação. Não usar a busca para mudar criação, modal, API ou persistência.
