-- Card anônimo de Chegaram a mais na Entrada no pátio. Não é Stage de troca e não exige IBC.

CREATE TABLE "EntradaChegaramAMais" (
    "id" TEXT NOT NULL,
    "expedicaoIbcId" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EntradaChegaramAMais_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "EntradaChegaramAMais_expedicaoIbcId_ordem_key" ON "EntradaChegaramAMais"("expedicaoIbcId", "ordem");

CREATE INDEX "EntradaChegaramAMais_expedicaoIbcId_idx" ON "EntradaChegaramAMais"("expedicaoIbcId");

ALTER TABLE "EntradaChegaramAMais" ADD CONSTRAINT "EntradaChegaramAMais_expedicaoIbcId_fkey" FOREIGN KEY ("expedicaoIbcId") REFERENCES "ExpedicaoIbc"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Stage sem cadastro que nasceu como Chegaram a mais vira card anônimo. Troca futura permanece no stage.
INSERT INTO "EntradaChegaramAMais" ("id", "expedicaoIbcId", "ordem", "criadoEm")
SELECT
    s."id",
    s."expedicaoIbcId",
    ROW_NUMBER() OVER (PARTITION BY s."expedicaoIbcId" ORDER BY s."id") - 1,
    CURRENT_TIMESTAMP
FROM "ConciliacaoTrocaStage" s
WHERE s."origem" = 'CHEGARAM_A_MAIS'
  AND s."ibcCadastradoId" IS NULL;

DELETE FROM "ConciliacaoTrocaStage"
WHERE "origem" = 'CHEGARAM_A_MAIS'
  AND "ibcCadastradoId" IS NULL;
