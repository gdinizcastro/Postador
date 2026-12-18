-- Pro + IA, plano anual e estúdio de IA.
CREATE TYPE "PlanTier" AS ENUM ('PRO', 'PRO_AI');
CREATE TYPE "BillingCycle" AS ENUM ('MONTHLY', 'YEARLY');
CREATE TYPE "AiCreationKind" AS ENUM ('IMAGE', 'VIDEO', 'ANALYSIS');
CREATE TYPE "AiCreationStatus" AS ENUM ('PROCESSING', 'DONE', 'FAILED');

ALTER TYPE "AiCaptionMode" ADD VALUE 'IMAGE';
ALTER TYPE "AiCaptionMode" ADD VALUE 'VIDEO';
ALTER TYPE "AiCaptionMode" ADD VALUE 'ANALYSIS';

ALTER TABLE "Workspace" ADD COLUMN "tier" "PlanTier" NOT NULL DEFAULT 'PRO',
ADD COLUMN "aiTrialEndsAt" TIMESTAMP(3);

ALTER TABLE "Subscription" ADD COLUMN "tier" "PlanTier" NOT NULL DEFAULT 'PRO',
ADD COLUMN "cycle" "BillingCycle" NOT NULL DEFAULT 'MONTHLY';

ALTER TABLE "PixPayment" ADD COLUMN "tier" "PlanTier" NOT NULL DEFAULT 'PRO';

ALTER TABLE "Media" ADD COLUMN "keepUntil" TIMESTAMP(3);

CREATE TABLE "AiCreation" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "userId" TEXT,
    "kind" "AiCreationKind" NOT NULL,
    "status" "AiCreationStatus" NOT NULL DEFAULT 'PROCESSING',
    "prompt" TEXT NOT NULL,
    "options" JSONB,
    "mediaId" TEXT,
    "result" TEXT,
    "error" TEXT,
    "externalId" TEXT,
    "usageId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AiCreation_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "AiCreation_workspaceId_kind_createdAt_idx" ON "AiCreation"("workspaceId", "kind", "createdAt");
CREATE INDEX "AiCreation_status_idx" ON "AiCreation"("status");
ALTER TABLE "AiCreation" ADD CONSTRAINT "AiCreation_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AiCreation" ADD CONSTRAINT "AiCreation_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "Media"("id") ON DELETE SET NULL ON UPDATE CASCADE;
