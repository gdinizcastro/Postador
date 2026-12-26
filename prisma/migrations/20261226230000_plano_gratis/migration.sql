-- Plano Grátis: para onde vai a conta quando o teste ou a assinatura acaba.
-- Fica numa migração separada porque o Postgres não deixa usar um valor novo de enum na mesma transação em que ele é criado.
ALTER TYPE "Plan" ADD VALUE IF NOT EXISTS 'FREE' BEFORE 'INACTIVE';
