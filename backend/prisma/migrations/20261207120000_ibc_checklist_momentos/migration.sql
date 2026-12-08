-- CreateEnum
CREATE TYPE "IbcChecklistMomento" AS ENUM ('ENTRADA_PATIO', 'SAIDA_VIAGEM', 'CADASTRO', 'CONVERSAO');

-- AlterTable
ALTER TABLE "ChecklistModelo" ADD COLUMN "momentos" "IbcChecklistMomento"[] NOT NULL DEFAULT ARRAY[]::"IbcChecklistMomento"[];

-- Checklists de IBC já em uso na Entrada no pátio continuam obrigatórios. Vistoria permanece vazia.
UPDATE "ChecklistModelo"
SET "momentos" = ARRAY['ENTRADA_PATIO']::"IbcChecklistMomento"[]
WHERE "tipo" = 'IBC';
