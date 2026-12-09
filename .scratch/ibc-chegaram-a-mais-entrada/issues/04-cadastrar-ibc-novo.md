# 04 — Cadastrar IBC novo sem origem no card

**Linear:** [WOR-88](https://linear.app/workapool/issue/WOR-88/cadastrar-ibc-novo-sem-origem-no-card)

**Parent:** [WOR-84](https://linear.app/workapool/issue/WOR-84/chegaram-a-mais-quantidade-no-fechar-viagem-resolucao-na-entrada)

**Spec:** `backend/src/features/ibc/docs/adr/0001-chegaram-a-mais-quantidade-na-entrada.md`

**What to build:** No card anônimo, sem apontar origem, o operador cadastra um IBC novo com o mesmo formulário da Gestão de IBC (data limite de uso, homologação, grupo). O IBC nasce, o card vira a entrada dele para inspeção, e nenhuma Abertura é fechada. Depois desse cadastro, reabrir a viagem dessa carga é recusado até o fluxo de cancelamento cabível.

**Blocked by:** 01 — Fechar viagem: quantidade + cards anônimos

**Status:** blocked

**Seam:** resolver card na Entrada — cadastro sem origem. Testar o comando público de cadastro no card.

- [ ] O card oferece cadastro sem origem com data limite de uso, homologação e grupo (paridade Gestão de IBC).
- [ ] Após o cadastro, o card vira a entrada do IBC novo e segue para inspeção.
- [ ] O cadastro não fecha Abertura e não gera Crédito de container.
- [ ] Com IBC novo cadastrado nesse fechamento, Reabrir viagem é recusado.
- [ ] Não há modal pós-cadastro pedindo dívida para fechar.
