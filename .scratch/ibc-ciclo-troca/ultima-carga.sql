SELECT c."codCar", c.destino, c.situacao, e."fechadoEm", e."viagemFechadaEm", e.id AS expedicao_id
FROM "ExpedicaoIbc" e
JOIN "Cargas" c ON c.id = e."cargaId"
ORDER BY COALESCE(e."viagemFechadaEm", e."fechadoEm") DESC
LIMIT 8;
