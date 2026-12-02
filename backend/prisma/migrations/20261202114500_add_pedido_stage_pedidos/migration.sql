-- CreateTable
CREATE TABLE "pedido_stage_pedidos" (
    "id" TEXT NOT NULL,
    "cargaId" TEXT NOT NULL,
    "numPed" INTEGER NOT NULL,
    "codCar" INTEGER NOT NULL,
    "stageStartedAt" TIMESTAMP(3),
    "openAccumulatedMs" INTEGER NOT NULL DEFAULT 0,
    "observedPeso" DECIMAL(18,6) NOT NULL,
    "savedPosCar" INTEGER NOT NULL,
    "confirmedNumPedsSnapshot" JSONB NOT NULL,
    "lastObservedSitPed" INTEGER NOT NULL,
    "pausedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pedido_stage_pedidos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "pedido_stage_pedidos_numPed_codCar_key" ON "pedido_stage_pedidos"("numPed", "codCar");

-- CreateIndex
CREATE INDEX "pedido_stage_pedidos_codCar_idx" ON "pedido_stage_pedidos"("codCar");

-- AddForeignKey
ALTER TABLE "pedido_stage_pedidos" ADD CONSTRAINT "pedido_stage_pedidos_cargaId_fkey" FOREIGN KEY ("cargaId") REFERENCES "Cargas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
