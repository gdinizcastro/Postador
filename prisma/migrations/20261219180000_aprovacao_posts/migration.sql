-- Aprovação dos posts pelo cliente (plano Agência).
-- CreateEnum
CREATE TYPE "ApprovalStatus" AS ENUM ('NONE', 'PENDING', 'APPROVED', 'CHANGES_REQUESTED');

-- AlterTable
ALTER TABLE "Company" ADD COLUMN     "approvalEnabled" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Post" ADD COLUMN     "approvalAt" TIMESTAMP(3),
ADD COLUMN     "approvalBy" TEXT,
ADD COLUMN     "approvalHeldNotified" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "approvalNote" TEXT,
ADD COLUMN     "approvalRemindersSent" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "approvalRequestedAt" TIMESTAMP(3),
ADD COLUMN     "approvalStatus" "ApprovalStatus" NOT NULL DEFAULT 'NONE';

-- CreateTable
CREATE TABLE "Approver" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Approver_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PostApproval" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "approverName" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "tokenHash" TEXT NOT NULL,
    "tokenEnc" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PostApproval_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Approver_companyId_idx" ON "Approver"("companyId");

-- CreateIndex
CREATE UNIQUE INDEX "PostApproval_tokenHash_key" ON "PostApproval"("tokenHash");

-- CreateIndex
CREATE INDEX "PostApproval_postId_idx" ON "PostApproval"("postId");

-- AddForeignKey
ALTER TABLE "Approver" ADD CONSTRAINT "Approver_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PostApproval" ADD CONSTRAINT "PostApproval_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE;

