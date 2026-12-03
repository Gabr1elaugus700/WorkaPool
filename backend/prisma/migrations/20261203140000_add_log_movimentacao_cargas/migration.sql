-- CreateEnum
CREATE TYPE "OrigemLogMovimentacaoCarga" AS ENUM ('USUARIO', 'WATCHDOG');

-- CreateEnum
CREATE TYPE "MotivoLogMovimentacaoCarga" AS ENUM ('ALOCOU', 'TIROU', 'MUDOU_DE_CARGA', 'ENTROU_EM_STAGE', 'PAUSOU_STAGE', 'RESETOU_RELÓGIO', 'SAIU_POR_TEMPO', 'SAIU_POR_PESO_ABERTO', 'VOLTOU_POSICAO', 'FOI_PARA_O_FIM', 'SAIU_POR_CAPACIDADE', 'PESO_CONFIRMADO_CAIU', 'SAIU_NO_FECHAMENTO');

-- CreateTable
CREATE TABLE "log_movimentacao_cargas" (
    "id" TEXT NOT NULL,
    "codCar" INTEGER NOT NULL,
    "numPed" INTEGER NOT NULL,
    "ocorridoEm" TIMESTAMP(3) NOT NULL,
    "origem" "OrigemLogMovimentacaoCarga" NOT NULL,
    "usuarioId" TEXT,
    "role" "Role",
    "motivo" "MotivoLogMovimentacaoCarga" NOT NULL,
    "sitpedAntes" INTEGER,
    "sitpedAgora" INTEGER,
    "pesoConfirmado" DECIMAL(18,6),
    "pesoObservado" DECIMAL(18,6),
    "posCarAntes" INTEGER,
    "posCarAgora" INTEGER,
    "codCarDestino" INTEGER,

    CONSTRAINT "log_movimentacao_cargas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "log_movimentacao_cargas_codCar_ocorridoEm_idx" ON "log_movimentacao_cargas"("codCar", "ocorridoEm");

-- CreateIndex
CREATE INDEX "log_movimentacao_cargas_numPed_ocorridoEm_idx" ON "log_movimentacao_cargas"("numPed", "ocorridoEm");
