import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const migrationPath = "prisma/migrations/20261210231500_motivos_perda/migration.sql";

describe("migration Motivo de Perda", () => {
  it("semeia Frete, Preço, Margem, Estoque e Outro ativos e não remove o enum da justificativa", () => {
    const sql = readFileSync(migrationPath, "utf8");

    assert.match(sql, /CREATE TABLE "motivos_perda"/);
    assert.match(sql, /"nome" TEXT NOT NULL/);
    assert.match(sql, /"ativo" BOOLEAN NOT NULL DEFAULT true/);
    assert.match(sql, /CREATE UNIQUE INDEX "motivos_perda_nome_lower_key" ON "motivos_perda" \(lower\("nome"\)\)/);
    assert.match(sql, /'Frete',\s*true/);
    assert.match(sql, /'Preço',\s*true/);
    assert.match(sql, /'Margem',\s*true/);
    assert.match(sql, /'Estoque',\s*true/);
    assert.match(sql, /'Outro',\s*true/);
    assert.doesNotMatch(sql, /LossReasonCode/);
    assert.doesNotMatch(sql, /DROP COLUMN "code"/);
    assert.doesNotMatch(sql, /loss_reasons/);
  });
});
