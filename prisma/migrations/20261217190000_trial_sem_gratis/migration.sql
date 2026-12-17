-- Fim do plano Grátis (17/12/2026): só teste grátis de 14 dias do Pro, sem cartão.
-- FREE vira INACTIVE (sem plano) e entra o TRIAL.
ALTER TYPE "Plan" RENAME VALUE 'FREE' TO 'INACTIVE';
ALTER TYPE "Plan" ADD VALUE 'TRIAL' BEFORE 'PRO';

ALTER TABLE "Workspace" ADD COLUMN "trialEndsAt" TIMESTAMP(3),
ADD COLUMN "trialReminderSentAt" TIMESTAMP(3);
