# 02 — Apontar Abertura no card de Chegaram a mais

**Linear:** [WOR-86](https://linear.app/workapool/issue/WOR-86/apontar-abertura-no-card-de-chegaram-a-mais)

**Parent:** [WOR-84](https://linear.app/workapool/issue/WOR-84/chegaram-a-mais-quantidade-no-fechar-viagem-resolucao-na-entrada)

**Spec:** `backend/src/features/ibc/docs/adr/0001-chegaram-a-mais-quantidade-na-entrada.md`

**What to build:** Em cada card anônimo de Chegaram a mais, o operador busca ou escolhe, em toda a empresa, o container que está em Abertura. Apontar esse identificador fecha só a dívida daquele container, no cliente em que ele ficou em custódia, e o card vira a entrada desse IBC para inspeção. Não fecha dívida de outro cliente nem de outro container do mesmo cliente. Enquanto um card aponta um IBC, outro card não pode apontar o mesmo.

**Blocked by:** 01 — Fechar viagem: quantidade + cards anônimos

**Status:** blocked

**Seam:** resolver card na Entrada — apontar Abertura. Testar o comando público que resolve o card, não o repositório.

- [ ] O card lista/busca Aberturas em aberto em escopo empresa (não só clientes desta carga).
- [ ] Apontar uma Abertura fecha a dívida daquele mesmo container e abre a Entrada dele para inspeção.
- [ ] Não fecha dívida de outro cliente nem outra Abertura do mesmo cliente.
- [ ] Um container ocupa no máximo um card; o segundo apontamento é recusado enquanto o primeiro mantém o claim.
- [ ] Não há cadastro novo neste caminho.
