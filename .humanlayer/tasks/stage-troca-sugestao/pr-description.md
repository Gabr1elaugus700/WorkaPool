[Epic #31](https://github.com/Gabr1elaugus700/WorkaPool/issues/31)

## Why the change

O card do stage de troca pedia o grupo num campo livre e escondia o pedido e o cliente, então o cadastro da placa não aproveitava os containers que esse cliente ainda tem.

## Special things to note

- Este PR também traz dois commits que ainda não estavam na epic remota: momentos de execução do checklist (#356) e o fechamento da troca pelo container que voltou. A migration `20261207180000_ibc_ciclo_troca` precisa estar aplicada para esse fechamento persistir.
- Clicar numa sugestão só preenche grupo e homologação. O cadastro continua criando um IBC novo e não vincula o identificador de quem está no cliente.
- Stage sem cliente, como Chegaram a mais, recebe `sugestoes: []` e não mostra a frase de lista vazia.

## Change outline

Pedido e cliente saem da linha miúda. A placa passa a ser o mesmo seletor do cadastro de IBC.

```diff
 <StageTrocaCard>
-  meta: Carga · pedido · cliente
+  Pedido          FileText, text-base
+  Cliente         Building2, text-base
+  Carga
   useIbcProdutoConfig()
-  input Grupo
-  checkbox Container universal
-  checkbox Homologado
+  <StageTrocaSugestoes>
+    <IbcContainerChip onSelect />
+  <CadastroIbcPlacaFields>
   Cadastrar → POST { homologado, grupoCodigo? }
```

Cada stage do GET de cargas aguardando entrada ganha o cliente, quando faltava, e a lista de sugestão.

```ts
type SugestaoStageTroca = {
  identificador: string
  grupoCodigo: string | null
  homologado: boolean
  corHex: string | null
  universal: boolean
}
```

```text
listStagesSemCadastro
  se numPed e cliente ou codCli vazio
    completa pelo CargaPedidoIbc da carga
listIbcsNoCliente(codClis)
  custódia CLIENTE
  sem baixa, sem substituição
  alocação aberta daquele codCli
anexarSugestoesStageEntrada
  agrupa por codCli
  ordena o identificador em pt-BR
  stage sem codCli → []
stageTrocaPlaca.inicial
  se todas as sugestões têm a mesma placa
    essa placa já vem selecionada
  senão
    Homologado, sem grupo
clique no chip
  copia a placa
  universal → grupo vazio e não homologado
```

```text
frontend/src/features/ibc/
├── components/StageTrocaCard.tsx        # pedido, cliente e placa
├── components/StageTrocaSugestoes.tsx   # chips do cliente
└── utils/stageTrocaPlaca.ts             # consenso e clique
backend/src/features/ibc/
├── services/anexarSugestoesStageEntrada.ts
├── repositories/IbcConciliacaoRepository.ts
└── useCases/ListCargasAguardandoEntradaPatio.use-case.ts
```
