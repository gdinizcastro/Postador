-- Plano Agência (escondido até AGENCY_ENABLED=true) e o teste grátis de 3 dias dele.
ALTER TYPE "PlanTier" ADD VALUE 'AGENCY';
ALTER TABLE "Workspace" ADD COLUMN "agencyTrialEndsAt" TIMESTAMP(3);
