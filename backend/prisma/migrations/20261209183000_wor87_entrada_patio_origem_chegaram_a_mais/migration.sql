-- WOR-87: a entrada nascida ao apontar Venda no card de Chegaram a mais.
ALTER TYPE "EntradaPatioOrigem" ADD VALUE IF NOT EXISTS 'CHEGARAM_A_MAIS';
