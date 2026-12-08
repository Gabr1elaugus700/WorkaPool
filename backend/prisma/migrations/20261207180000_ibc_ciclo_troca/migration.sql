-- Ciclo da troca: classificação da troca, chegaram a mais por container, stage sem abertura.

CREATE TYPE "ClassificacaoTrocaIbc" AS ENUM ('REALIZADA', 'SEM_IDENTIFICADOR', 'FUTURA');

CREATE TYPE "OrigemStageTroca" AS ENUM ('TROCA', 'CHEGARAM_A_MAIS');

ALTER TYPE "IbcSaldoTipo" ADD VALUE 'CREDITO_CONTAINER';

ALTER TABLE "ConciliacaoViagemIbc" ADD COLUMN "classificacaoTroca" "ClassificacaoTrocaIbc",
ADD COLUMN "ibcVoltouId" TEXT;

CREATE UNIQUE INDEX "ConciliacaoViagemIbc_ibcVoltouId_key" ON "ConciliacaoViagemIbc"("ibcVoltouId");

ALTER TABLE "ConciliacaoViagemIbc" ADD CONSTRAINT "ConciliacaoViagemIbc_ibcVoltouId_fkey" FOREIGN KEY ("ibcVoltouId") REFERENCES "Ibc"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "ConciliacaoChegaramAMais" (
    "id" TEXT NOT NULL,
    "expedicaoIbcId" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL,
    "ibcId" TEXT,
    "semIdentificador" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "ConciliacaoChegaramAMais_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ConciliacaoChegaramAMais_expedicaoIbcId_ordem_key" ON "ConciliacaoChegaramAMais"("expedicaoIbcId", "ordem");

CREATE INDEX "ConciliacaoChegaramAMais_expedicaoIbcId_idx" ON "ConciliacaoChegaramAMais"("expedicaoIbcId");

ALTER TABLE "ConciliacaoChegaramAMais" ADD CONSTRAINT "ConciliacaoChegaramAMais_expedicaoIbcId_fkey" FOREIGN KEY ("expedicaoIbcId") REFERENCES "ExpedicaoIbc"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ConciliacaoChegaramAMais" ADD CONSTRAINT "ConciliacaoChegaramAMais_ibcId_fkey" FOREIGN KEY ("ibcId") REFERENCES "Ibc"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ConciliacaoTrocaStage" ALTER COLUMN "alocacaoIbcId" DROP NOT NULL;
ALTER TABLE "ConciliacaoTrocaStage" ALTER COLUMN "ibcId" DROP NOT NULL;
ALTER TABLE "ConciliacaoTrocaStage" ALTER COLUMN "numPed" DROP NOT NULL;

ALTER TABLE "ConciliacaoTrocaStage" ADD COLUMN "codCli" TEXT,
ADD COLUMN "cliente" TEXT,
ADD COLUMN "identificadorFicou" TEXT,
ADD COLUMN "origem" "OrigemStageTroca" NOT NULL DEFAULT 'TROCA',
ADD COLUMN "ibcCadastradoId" TEXT;

CREATE UNIQUE INDEX "ConciliacaoTrocaStage_ibcCadastradoId_key" ON "ConciliacaoTrocaStage"("ibcCadastradoId");

ALTER TABLE "ConciliacaoTrocaStage" ADD CONSTRAINT "ConciliacaoTrocaStage_ibcCadastradoId_fkey" FOREIGN KEY ("ibcCadastradoId") REFERENCES "Ibc"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
