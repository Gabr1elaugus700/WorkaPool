\echo '--- STAGES ---'
SELECT id, "alocacaoIbcId", "ibcId", "numPed", "codCli", cliente, "identificadorFicou", origem, "ibcCadastradoId", "criadoEm"
FROM "ConciliacaoTrocaStage"
WHERE "expedicaoIbcId" = 'd2a0f70c-a811-479e-9276-1968acfa544a'
ORDER BY "criadoEm";

\echo '--- CONCILIACOES ---'
SELECT cv.destino, cv.modalidade, cv."classificacaoTroca", cv."numPed",
       saida.identificador AS ficou, voltou.identificador AS voltou,
       cv."ibcEntradaId"
FROM "ConciliacaoViagemIbc" cv
JOIN "AlocacaoIbc" a ON a.id = cv."alocacaoIbcId"
JOIN "Ibc" saida ON saida.id = a."ibcId"
LEFT JOIN "Ibc" voltou ON voltou.id = cv."ibcVoltouId"
WHERE cv."expedicaoIbcId" = 'd2a0f70c-a811-479e-9276-1968acfa544a'
ORDER BY saida.identificador;

\echo '--- SALDO ---'
SELECT tipo, quantidade, "codCli", cliente, "numPed", identificador, "ibcId", motivo, "createdAt"
FROM "IbcSaldoLancamento"
WHERE "expedicaoIbcId" = 'd2a0f70c-a811-479e-9276-1968acfa544a'
ORDER BY "createdAt";

\echo '--- ALOCACOES ---'
SELECT i.identificador, i.custodia, i."motivoBaixa", i.aquisicao, i."trocaEntradaId",
       a."numPed", a."encerradaEm", a."emprestimoVenceEm"
FROM "AlocacaoIbc" a
JOIN "Ibc" i ON i.id = a."ibcId"
WHERE a."expedicaoIbcId" = 'd2a0f70c-a811-479e-9276-1968acfa544a'
   OR a."cargaId" = (SELECT "cargaId" FROM "ExpedicaoIbc" WHERE id = 'd2a0f70c-a811-479e-9276-1968acfa544a')
ORDER BY i.identificador;

\echo '--- ENTRADAS dos IBCs da carga ---'
SELECT i.identificador, e.origem, e.status, e."abertoEm", e."concluidoEm"
FROM "EntradaPatioIbc" e
JOIN "Ibc" i ON i.id = e."ibcId"
WHERE e."ibcId" IN (
  SELECT a."ibcId" FROM "AlocacaoIbc" a
  WHERE a."cargaId" = (SELECT "cargaId" FROM "ExpedicaoIbc" WHERE id = 'd2a0f70c-a811-479e-9276-1968acfa544a')
)
OR e."ibcId" IN (
  SELECT "ibcCadastradoId" FROM "ConciliacaoTrocaStage"
  WHERE "expedicaoIbcId" = 'd2a0f70c-a811-479e-9276-1968acfa544a' AND "ibcCadastradoId" IS NOT NULL
)
ORDER BY e."abertoEm";

\echo '--- IBC TROCA recentes ---'
SELECT identificador, custodia, aquisicao, "tipoCadastro", "dataLimite", "createdAt", "motivoBaixa"
FROM "Ibc"
WHERE aquisicao = 'TROCA' OR "tipoCadastro" = 'TROCA'
ORDER BY "createdAt" DESC
LIMIT 15;
