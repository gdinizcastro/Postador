-- CreateEnum
CREATE TYPE "DeletionStatus" AS ENUM ('RECEIVED', 'COMPLETED');

-- AlterTable
ALTER TABLE "SocialAccount" ADD COLUMN     "providerUserId" TEXT;

-- CreateTable
CREATE TABLE "DataDeletionRequest" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerUserId" TEXT NOT NULL,
    "status" "DeletionStatus" NOT NULL DEFAULT 'RECEIVED',
    "deletedCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "DataDeletionRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DataDeletionRequest_code_key" ON "DataDeletionRequest"("code");

-- CreateIndex
CREATE INDEX "SocialAccount_platform_providerUserId_idx" ON "SocialAccount"("platform", "providerUserId");
