-- CreateTable
CREATE TABLE "AlertaPedidoAbertura" (
    "id" TEXT NOT NULL,
    "cargaId" TEXT NOT NULL,
    "codCar" INTEGER NOT NULL,
    "codCli" TEXT NOT NULL,
    "cliente" TEXT NOT NULL,
    "texto" TEXT NOT NULL,
    "fechadaEm" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AlertaPedidoAbertura_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AlertaPedidoAberturaCopia" (
    "id" TEXT NOT NULL,
    "alertaId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "dispensadoEm" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AlertaPedidoAberturaCopia_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AlertaPedidoAbertura_cargaId_codCli_key" ON "AlertaPedidoAbertura"("cargaId", "codCli");

-- CreateIndex
CREATE INDEX "AlertaPedidoAbertura_fechadaEm_idx" ON "AlertaPedidoAbertura"("fechadaEm");

-- CreateIndex
CREATE UNIQUE INDEX "AlertaPedidoAberturaCopia_alertaId_userId_key" ON "AlertaPedidoAberturaCopia"("alertaId", "userId");

-- CreateIndex
CREATE INDEX "AlertaPedidoAberturaCopia_userId_dispensadoEm_idx" ON "AlertaPedidoAberturaCopia"("userId", "dispensadoEm");

-- AddForeignKey
ALTER TABLE "AlertaPedidoAbertura" ADD CONSTRAINT "AlertaPedidoAbertura_cargaId_fkey" FOREIGN KEY ("cargaId") REFERENCES "Cargas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AlertaPedidoAberturaCopia" ADD CONSTRAINT "AlertaPedidoAberturaCopia_alertaId_fkey" FOREIGN KEY ("alertaId") REFERENCES "AlertaPedidoAbertura"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AlertaPedidoAberturaCopia" ADD CONSTRAINT "AlertaPedidoAberturaCopia_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
