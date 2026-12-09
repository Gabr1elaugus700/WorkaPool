-- WOR-88: entrada do IBC nascido no card anônimo. Não entra no zod público de abertura.

ALTER TYPE "EntradaPatioOrigem" ADD VALUE IF NOT EXISTS 'CHEGARAM_A_MAIS';
