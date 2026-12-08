## Summary

A seta âmbar do card de Entrada no pátio reabre a viagem inteira. Uma confirmação por carga.

```text
CargaIbcCard (Entrada no pátio)
  seta âmbar                 ADMIN, GERENTE_DPTO
    confirma
      POST /expedicoes/:codCar/reabrir-viagem
        ReabrirViagemIbcUseCase
          recusa: papel, viagem aberta, entrada concluída,
                  stage cadastrado, custódia divergente, saldo posterior
          senão desfaz o Fechar viagem numa transação
  check verde                abre a entrada (ADMIN, ALMOX)
```

GERENTE_DPTO passa a ver o quadro. ALMOX continua na entrada e não vê a seta. LOGISTICA continua fora do quadro; a chamada responde `403 IBC_VIAGEM_REABERTURA_FORBIDDEN`.

Resolve #549
Parte de #31

## Evidence

- **Before:** a seta do card navegava para Fechar viagem. A reabertura estava num botão dentro do diálogo de entrada.
  **After:** `CargaIbcCard` — "a seta do card confirma e reabre a viagem uma vez" passou. O diálogo não oferece mais "Voltar para em viagem".
- **Before:** viagem fechada só voltava a Em viagem fechando de novo por cima do apontamento errado.
  **After:** `ReabrirViagemIbcUseCase` — 19 testes passaram, inclusive Retornou, Ficou, Troca, Chegaram a mais, saldo, aviso e as recusas sem gravação. Quadro e rotas: 40 testes passaram.

## Merge Danger

**Door:** two-way

Reverter o PR tira o comando e a seta. Uma viagem já reaberta não volta ao fechamento anterior: entradas pendentes, saldo e aviso daquele fechamento já foram apagados.

**Blast Radius:** quadro

Expedição IBC. Preparar, conciliar, Fechar viagem, inspecionar e concluir entrada continuam só com ADMIN e ALMOX.
