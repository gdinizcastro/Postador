-- AlterTable
ALTER TABLE "PostTarget" ADD COLUMN     "url" TEXT;

-- CreateIndex
CREATE INDEX "Post_status_scheduledAt_idx" ON "Post"("status", "scheduledAt");

-- CreateIndex
CREATE INDEX "PostTarget_socialAccountId_status_idx" ON "PostTarget"("socialAccountId", "status");
