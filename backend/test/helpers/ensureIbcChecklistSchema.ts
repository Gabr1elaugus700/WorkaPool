import { PrismaClient } from "@prisma/client";
import { ensureIbcCadastroSchema } from "./ensureIbcCadastroSchema";

/**
 * Ensures IBC checklist columns/enum exist on workapool_test.
 */
export async function ensureIbcChecklistSchema(
  prisma: PrismaClient,
): Promise<void> {
  await ensureIbcCadastroSchema(prisma);

  await prisma.$executeRawUnsafe(`
    DO $$ BEGIN
      CREATE TYPE "ChecklistTipo" AS ENUM ('VISTORIA', 'IBC');
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$
  `);

  await prisma.$executeRawUnsafe(`
    DO $$ BEGIN
      CREATE TYPE "ChecklistItemTipo" AS ENUM ('NUMERICO', 'SIM_NAO');
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$
  `);
  await prisma.$executeRawUnsafe(`
    DO $$ BEGIN
      CREATE TYPE "ChecklistItemRespostaEsperada" AS ENUM ('SIM', 'NAO');
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$
  `);

  const statements = [
    `ALTER TABLE "ChecklistItem" ADD COLUMN IF NOT EXISTS "critico" BOOLEAN NOT NULL DEFAULT false`,
    `ALTER TABLE "ChecklistItem" ADD COLUMN IF NOT EXISTS "ativo" BOOLEAN NOT NULL DEFAULT true`,
    `ALTER TABLE "ChecklistItem" ADD COLUMN IF NOT EXISTS "tipo" "ChecklistItemTipo" NOT NULL DEFAULT 'NUMERICO'`,
    `ALTER TABLE "ChecklistItem" ADD COLUMN IF NOT EXISTS "respostaEsperada" "ChecklistItemRespostaEsperada"`,
    `ALTER TABLE "ChecklistItem" ADD COLUMN IF NOT EXISTS "bloqueante" BOOLEAN`,
    `ALTER TABLE "ChecklistModelo" ADD COLUMN IF NOT EXISTS "tipo" "ChecklistTipo" NOT NULL DEFAULT 'VISTORIA'`,
    `ALTER TABLE "ChecklistModelo" ADD COLUMN IF NOT EXISTS "notaMinimaCritico" DOUBLE PRECISION`,
    `ALTER TABLE "ChecklistModelo" ADD COLUMN IF NOT EXISTS "mediaMinima" DOUBLE PRECISION`,
    `ALTER TABLE "ChecklistModelo" ADD COLUMN IF NOT EXISTS "ativo" BOOLEAN NOT NULL DEFAULT true`,
    `ALTER TABLE "ChecklistModeloItem" ADD COLUMN IF NOT EXISTS "ordem" INTEGER NOT NULL DEFAULT 0`,
    `CREATE INDEX IF NOT EXISTS "ChecklistModelo_tipo_idx" ON "ChecklistModelo"("tipo")`,
    `CREATE TABLE IF NOT EXISTS "IbcChecklistVinculo" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "ibcId" TEXT NOT NULL REFERENCES "Ibc"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
      "checklistModeloId" TEXT NOT NULL REFERENCES "ChecklistModelo"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
      "vinculadoPorId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
      "vinculadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE UNIQUE INDEX IF NOT EXISTS "IbcChecklistVinculo_ibcId_checklistModeloId_key" ON "IbcChecklistVinculo"("ibcId", "checklistModeloId")`,
    `CREATE INDEX IF NOT EXISTS "IbcChecklistVinculo_checklistModeloId_idx" ON "IbcChecklistVinculo"("checklistModeloId")`,
    `DO $$ BEGIN
      CREATE TYPE "IbcChecklistSituacao" AS ENUM ('ENTRADA_PATIO');
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$`,
    `ALTER TABLE "IbcChecklistVinculo" ADD COLUMN IF NOT EXISTS "situacao" "IbcChecklistSituacao" NOT NULL DEFAULT 'ENTRADA_PATIO'`,
    `DO $$ BEGIN
      CREATE TYPE "IbcChecklistMomento" AS ENUM ('ENTRADA_PATIO', 'SAIDA_VIAGEM', 'CADASTRO', 'CONVERSAO');
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$`,
    `DO $$ BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'ChecklistModelo' AND column_name = 'momentos'
      ) THEN
        ALTER TABLE "ChecklistModelo"
          ADD COLUMN "momentos" "IbcChecklistMomento"[] NOT NULL DEFAULT ARRAY[]::"IbcChecklistMomento"[];
        UPDATE "ChecklistModelo"
          SET "momentos" = ARRAY['ENTRADA_PATIO']::"IbcChecklistMomento"[]
          WHERE "tipo" = 'IBC';
      END IF;
    END $$`,
    `CREATE TABLE IF NOT EXISTS "IbcChecklistPadrao" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "produtoId" TEXT NOT NULL REFERENCES "IbcProduto"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
      "checklistModeloId" TEXT NOT NULL REFERENCES "ChecklistModelo"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
      "situacao" "IbcChecklistSituacao" NOT NULL DEFAULT 'ENTRADA_PATIO',
      "vinculadoPorId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
      "vinculadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE UNIQUE INDEX IF NOT EXISTS "IbcChecklistPadrao_produtoId_checklistModeloId_situacao_key" ON "IbcChecklistPadrao"("produtoId", "checklistModeloId", "situacao")`,
    `CREATE INDEX IF NOT EXISTS "IbcChecklistPadrao_checklistModeloId_idx" ON "IbcChecklistPadrao"("checklistModeloId")`,
  ];
  for (const sql of statements) {
    await prisma.$executeRawUnsafe(sql);
  }
}
