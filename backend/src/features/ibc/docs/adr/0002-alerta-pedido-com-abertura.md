# 0002. Alerta de pedido com abertura nasce no Fechar Carga e cada usuário dispensa o seu

## Status

Accepted

## Context

A Cliente who already has an Abertura can receive another container Pedido on a newly closed Carga. The people who can still hold that shipment need to hear about it before preparação. Aviso ao Representante is a different notice: it is born at Fechar Viagem, only for the empréstimo that stayed, and only for that Pedido's Representante. Saldo por vendedor is a quantity ledger and must not drive this signal.

The alert could have cleared itself when those older containers came back. That would keep the home truthful, and it would also hide the fact that the shipment was accepted while the client still owed a container.

## Decision

One **Alerta de pedido com abertura** per Cliente per Carga, created at Fechar Carga, for Venda and Empréstimo lines. Recipients are the Representante of each new Pedido, every Representante who already had an Abertura there, every GERENTE_DPTO, and every ADMIN. Each User dismisses only their own copy. Dismissal does not wait for the container to return and does not write the saldo. A later Carga for the same Cliente is a new alert.
