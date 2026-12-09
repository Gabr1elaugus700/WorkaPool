# 03 — Apontar Venda → Crédito de container no card

**Linear:** [WOR-87](https://linear.app/workapool/issue/WOR-87/apontar-venda-credito-de-container-no-card)

**Parent:** [WOR-84](https://linear.app/workapool/issue/WOR-84/chegaram-a-mais-quantidade-no-fechar-viagem-resolucao-na-entrada)

**Spec:** `backend/src/features/ibc/docs/adr/0001-chegaram-a-mais-quantidade-na-entrada.md`

**What to build:** No card anônimo de Chegaram a mais, o operador aponta um IBC que tinha sido Venda. O sistema nomeia Crédito de container do representante daquela saída, sem cadastro novo, e o card vira a entrada desse IBC para inspeção. O que não for Abertura nem Venda é recusado. Continua valendo um container por card.

**Blocked by:** 01 — Fechar viagem: quantidade + cards anônimos

**Status:** blocked

**Seam:** resolver card na Entrada — apontar Venda. Testar o comando público que resolve o card.

- [ ] O card permite apontar um IBC com motivo de baixa Venda (escopo empresa).
- [ ] O apontamento gera Crédito de container do representante daquela saída e manda o IBC para inspeção.
- [ ] Não abre cadastro novo e não abate Abertura neste caminho.
- [ ] Identificador que não é Abertura nem Venda é recusado.
- [ ] O mesmo IBC não pode ser claimado por dois cards ao mesmo tempo.
