-- Resolução do card anônimo fica na Entrada: Abertura, Venda ou cadastro novo.
-- Null = card ainda sem resolução. Um IBC ocupa no máximo um card.

CREATE TYPE "EntradaChegaramAMaisResolucao" AS ENUM ('ABERTURA', 'VENDA', 'CADASTRO_NOVO');

ALTER TABLE "EntradaChegaramAMais" ADD COLUMN "ibcId" TEXT;
ALTER TABLE "EntradaChegaramAMais" ADD COLUMN "resolucao" "EntradaChegaramAMaisResolucao";
ALTER TABLE "EntradaChegaramAMais" ADD COLUMN "entradaPatioIbcId" TEXT;

CREATE UNIQUE INDEX "EntradaChegaramAMais_ibcId_key" ON "EntradaChegaramAMais"("ibcId");
CREATE UNIQUE INDEX "EntradaChegaramAMais_entradaPatioIbcId_key" ON "EntradaChegaramAMais"("entradaPatioIbcId");

ALTER TABLE "EntradaChegaramAMais"
  ADD CONSTRAINT "EntradaChegaramAMais_ibcId_fkey"
  FOREIGN KEY ("ibcId") REFERENCES "Ibc"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "EntradaChegaramAMais"
  ADD CONSTRAINT "EntradaChegaramAMais_entradaPatioIbcId_fkey"
  FOREIGN KEY ("entradaPatioIbcId") REFERENCES "EntradaPatioIbc"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
