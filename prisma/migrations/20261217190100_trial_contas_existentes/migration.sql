-- Separado da migração anterior: o Postgres só deixa usar um valor novo de enum depois do COMMIT.
-- Contas que estavam no plano Grátis ganham 14 dias de teste do Pro a partir de hoje
-- (nada é apagado aqui; contas de teste antigas são removidas à mão, depois de conferidas).
ALTER TABLE "Workspace" ALTER COLUMN "plan" SET DEFAULT 'TRIAL';
UPDATE "Workspace" SET "plan" = 'TRIAL', "trialEndsAt" = NOW() + INTERVAL '14 days' WHERE "plan" = 'INACTIVE';
