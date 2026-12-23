-- CreateEnum
CREATE TYPE "XCreditKind" AS ENUM ('PURCHASE', 'RECHARGE', 'ADMIN', 'POST');

-- AlterTable
ALTER TABLE "PixPayment" ADD COLUMN     "xCredits" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Workspace" ADD COLUMN     "xCredits" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "XCreditEntry" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "kind" "XCreditKind" NOT NULL,
    "delta" INTEGER NOT NULL,
    "amountCents" INTEGER NOT NULL DEFAULT 0,
    "note" TEXT,
    "ref" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "XCreditEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "XCreditSubscription" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "status" "SubscriptionStatus" NOT NULL DEFAULT 'PENDING',
    "credits" INTEGER NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "currentPeriodEnd" TIMESTAMP(3),
    "cardBrand" TEXT,
    "cardLastFour" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "XCreditSubscription_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "XCreditEntry_ref_key" ON "XCreditEntry"("ref");

-- CreateIndex
CREATE INDEX "XCreditEntry_workspaceId_createdAt_idx" ON "XCreditEntry"("workspaceId", "createdAt");

-- CreateIndex
CREATE INDEX "XCreditEntry_kind_createdAt_idx" ON "XCreditEntry"("kind", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "XCreditSubscription_workspaceId_key" ON "XCreditSubscription"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "XCreditSubscription_externalId_key" ON "XCreditSubscription"("externalId");

-- AddForeignKey
ALTER TABLE "XCreditEntry" ADD CONSTRAINT "XCreditEntry_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "XCreditSubscription" ADD CONSTRAINT "XCreditSubscription_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

