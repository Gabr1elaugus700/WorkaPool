\echo '--- vinculos HMH00031/32 ---'
SELECT 'checklist' AS origem, count(*) FROM "IbcChecklistVinculo" WHERE "ibcId" IN ('2bf8b548-b462-4f69-893a-1de13518e380','dc2c682f-8cef-488e-8435-8ed1f595c109')
UNION ALL
SELECT 'inspecao', count(*) FROM "IbcInspecao" WHERE "ibcId" IN ('2bf8b548-b462-4f69-893a-1de13518e380','dc2c682f-8cef-488e-8435-8ed1f595c109')
UNION ALL
SELECT 'saldo', count(*) FROM "IbcSaldoLancamento" WHERE "ibcId" IN ('2bf8b548-b462-4f69-893a-1de13518e380','dc2c682f-8cef-488e-8435-8ed1f595c109')
UNION ALL
SELECT 'alocacao', count(*) FROM "AlocacaoIbc" WHERE "ibcId" IN ('2bf8b548-b462-4f69-893a-1de13518e380','dc2c682f-8cef-488e-8435-8ed1f595c109');

\echo '--- prefixo ---'
SELECT prefixo, sequencial, identificador, "produtoId" FROM "Ibc" WHERE id IN ('2bf8b548-b462-4f69-893a-1de13518e380','dc2c682f-8cef-488e-8435-8ed1f595c109');
