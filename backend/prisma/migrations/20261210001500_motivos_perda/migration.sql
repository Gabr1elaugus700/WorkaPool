-- Cadastro de Motivo de Perda no lugar do enum LossReasonCode.
-- Justificativas existentes são religadas antes de remover a coluna code.

CREATE TABLE "motivos_perda" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "ordem" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "motivos_perda_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "motivos_perda_nome_lower_key" ON "motivos_perda" (lower("nome"));
CREATE INDEX "motivos_perda_ativo_ordem_idx" ON "motivos_perda"("ativo", "ordem");

INSERT INTO "motivos_perda" ("id", "nome", "ativo", "ordem", "createdAt", "updatedAt") VALUES
    ('a1111111-1111-4111-8111-111111111101', 'Frete', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('a1111111-1111-4111-8111-111111111102', 'Preço', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('a1111111-1111-4111-8111-111111111103', 'Margem', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('a1111111-1111-4111-8111-111111111104', 'Estoque', true, 4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('a1111111-1111-4111-8111-111111111105', 'Outro', true, 5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

ALTER TABLE "loss_reasons" ADD COLUMN "motivoId" TEXT;

UPDATE "loss_reasons" AS lr
SET "motivoId" = m."id"
FROM "motivos_perda" AS m
WHERE (lr."code"::text = 'FREIGHT' AND m."nome" = 'Frete')
   OR (lr."code"::text = 'PRICE' AND m."nome" = 'Preço')
   OR (lr."code"::text = 'MARGIN' AND m."nome" = 'Margem')
   OR (lr."code"::text = 'STOCK' AND m."nome" = 'Estoque')
   OR (lr."code"::text = 'OTHER' AND m."nome" = 'Outro');

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM "loss_reasons" WHERE "motivoId" IS NULL) THEN
        RAISE EXCEPTION 'loss_reasons sem motivoId após mapeamento do enum LossReasonCode';
    END IF;
END $$;

ALTER TABLE "loss_reasons" ALTER COLUMN "motivoId" SET NOT NULL;

ALTER TABLE "loss_reasons"
    ADD CONSTRAINT "loss_reasons_motivoId_fkey"
    FOREIGN KEY ("motivoId") REFERENCES "motivos_perda"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

DROP INDEX "loss_reasons_code_idx";
ALTER TABLE "loss_reasons" DROP COLUMN "code";
DROP TYPE "LossReasonCode";

CREATE INDEX "loss_reasons_motivoId_idx" ON "loss_reasons"("motivoId");
