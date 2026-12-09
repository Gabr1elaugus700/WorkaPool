BEGIN;

UPDATE "Ibc"
SET "trocaEntradaId" = NULL
WHERE "trocaEntradaId" IN (
  '2bf8b548-b462-4f69-893a-1de13518e380',
  'dc2c682f-8cef-488e-8435-8ed1f595c109'
);

UPDATE "ConciliacaoTrocaStage"
SET "ibcCadastradoId" = NULL
WHERE "expedicaoIbcId" = 'd2a0f70c-a811-479e-9276-1968acfa544a';

DELETE FROM "EntradaPatioIbc"
WHERE "ibcId" IN (
  '2bf8b548-b462-4f69-893a-1de13518e380',
  'dc2c682f-8cef-488e-8435-8ed1f595c109'
);

DELETE FROM "Ibc"
WHERE id IN (
  '2bf8b548-b462-4f69-893a-1de13518e380',
  'dc2c682f-8cef-488e-8435-8ed1f595c109'
);

COMMIT;

\echo '--- DEPOIS ---'
SELECT i.identificador, i.custodia, i."motivoBaixa", i."trocaEntradaId", a."numPed", a."emprestimoVenceEm"
FROM "AlocacaoIbc" a
JOIN "Ibc" i ON i.id = a."ibcId"
WHERE a."cargaId" = (SELECT "cargaId" FROM "ExpedicaoIbc" WHERE id = 'd2a0f70c-a811-479e-9276-1968acfa544a')
ORDER BY i.identificador;

SELECT id, "numPed", cliente, "identificadorFicou", "ibcCadastradoId"
FROM "ConciliacaoTrocaStage"
WHERE "expedicaoIbcId" = 'd2a0f70c-a811-479e-9276-1968acfa544a';

SELECT identificador FROM "Ibc" WHERE identificador IN ('HMH00031', 'HMH00032');
