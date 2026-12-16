-- CreateTable
CREATE TABLE "motivos_perda" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "motivos_perda_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "motivos_perda_nome_lower_key" ON "motivos_perda" (lower("nome"));

-- Seed
INSERT INTO "motivos_perda" ("id", "nome", "ativo", "updatedAt") VALUES
    ('a1111111-1111-4111-8111-111111111111', 'Frete', true, CURRENT_TIMESTAMP),
    ('a2222222-2222-4222-8222-222222222222', 'Preço', true, CURRENT_TIMESTAMP),
    ('a3333333-3333-4333-8333-333333333333', 'Margem', true, CURRENT_TIMESTAMP),
    ('a4444444-4444-4444-8444-444444444444', 'Estoque', true, CURRENT_TIMESTAMP),
    ('a5555555-5555-4555-8555-555555555555', 'Outro', true, CURRENT_TIMESTAMP);
