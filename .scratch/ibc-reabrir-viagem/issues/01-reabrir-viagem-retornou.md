# 01 — Reabrir viagem só com Retornou

**What to build:** ADMIN, no diálogo de Entrada no pátio de uma carga, confirma uma vez e devolve a viagem para Em viagem quando todo container que voltou ainda está com a entrada pendente e ninguém ficou no cliente, não houve Troca e não houve Chegaram a mais. As marcas da conciliação continuam. A carga sai da coluna Entrada no pátio e volta para Em viagem, pronta para corrigir e fechar de novo. Uma viagem com Ficou, Troca, Chegaram a mais ou Stage de troca é recusada inteira, sem desfazer nada, até o ticket que cobre esses casos.

**Blocked by:** None — can start immediately.

**Status:** done

A recusa de Ficou, Troca, Chegaram a mais e Stage de troca foi o recorte deste ticket. O ticket 03 substituiu essa recusa pelo desfazer.

- [x] O diálogo de Entrada no pátio mostra um único botão Voltar para em viagem para ADMIN, com confirmação de que a viagem volta para Em viagem, as entradas pendentes são canceladas e a conciliação pode ser corrigida.
- [x] ALMOX não vê o botão e a chamada é recusada com 403.
- [x] Confirmar numa viagem só de Retornou, com entradas ainda pendentes, cancela essas entradas e as inspeções ligadas a elas, devolve cada container a Em viagem com a alocação desta carga aberta, e zera quem fechou a viagem e quando.
- [x] As marcas da conciliação permanecem. Data limite de uso já vigente continua Inapto por esse motivo.
- [x] Depois do sucesso o diálogo fecha e a carga aparece em Em viagem, de onde o Fechar viagem volta a aceitar a conciliação.
- [x] Viagem ainda aberta ou entrada deste fechamento já concluída é recusada e não grava nada. Ficou, Troca, Chegaram a mais e Stage de troca deixaram de ser recusa neste recorte e passaram ao ticket 03.
