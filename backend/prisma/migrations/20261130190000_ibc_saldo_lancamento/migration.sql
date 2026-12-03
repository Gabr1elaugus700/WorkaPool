-- CreateEnum
CREATE TYPE "IbcSaldoTipo" AS ENUM ('DIVIDA', 'CREDITO_RETORNO', 'ABATIMENTO', 'AJUSTE');

-- CreateTable
CREATE TABLE "IbcSaldoLancamento" (
    "id" TEXT NOT NULL,
    "tipo" "IbcSaldoTipo" NOT NULL,
    "quantidade" INTEGER NOT NULL,
    "codRep" INTEGER,
    "codCli" TEXT,
    "cliente" TEXT,
    "numPed" TEXT,
    "ibcId" TEXT,
    "identificador" TEXT,
    "expedicaoIbcId" TEXT,
    "codCar" INTEGER,
    "motivo" TEXT,
    "actorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IbcSaldoLancamento_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "IbcSaldoLancamento_expedicaoIbcId_ibcId_tipo_key" ON "IbcSaldoLancamento"("expedicaoIbcId", "ibcId", "tipo");

-- CreateIndex
CREATE INDEX "IbcSaldoLancamento_codRep_codCli_idx" ON "IbcSaldoLancamento"("codRep", "codCli");

-- AddForeignKey
ALTER TABLE "IbcSaldoLancamento" ADD CONSTRAINT "IbcSaldoLancamento_expedicaoIbcId_fkey" FOREIGN KEY ("expedicaoIbcId") REFERENCES "ExpedicaoIbc"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IbcSaldoLancamento" ADD CONSTRAINT "IbcSaldoLancamento_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
