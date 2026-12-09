-- WOR-86: a entrada do card de Chegaram a mais não é Retorno nem Troca.
ALTER TYPE "EntradaPatioOrigem" ADD VALUE IF NOT EXISTS 'CHEGARAM_A_MAIS';
