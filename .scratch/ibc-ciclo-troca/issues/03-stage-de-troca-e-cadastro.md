# 03 — Stage de troca e cadastro

**What to build:** Se um container voltou sem identificador, a Entrada no pátio da carga ganha um Stage de troca que guarda a carga de saída, quem ficou no cliente, o cliente e o pedido. O card permanece pelos dias que o cadastro demorar. O cadastro nesse card escolhe o grupo, pode ser Não homologado, liga o IBC novo em quem ficou e não abate a dívida. A inspeção só abre depois do cadastro.

**Blocked by:** 02 — Troca futura sem container no pátio

**Status:** ready-for-agent

- [ ] Fechar viagem com container no pátio sem identificador cria o Stage de troca naquela carga e a dívida de quem ficou.
- [ ] O stage mostra a carga de saída, o identificador de quem ficou, o cliente e o pedido.
- [ ] O cadastro aberto nesse card escolhe o grupo e aceita Não homologado, com grupo ou Container universal.
- [ ] O IBC nasce com Aquisição troca, ligado a quem ficou, e a Abertura de quem ficou continua aberta.
- [ ] A inspeção desse container é recusada antes do cadastro e passa a ser oferecida depois.
