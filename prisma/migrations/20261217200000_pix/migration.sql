-- Pix no checkout (17/12/2026): pagamento avulso de 1 mês do Pro + aviso 3 dias antes de vencer.
-- CreateEnum
CREATE TYPE "PixStatus" AS ENUM ('PENDING', 'APPROVED', 'EXPIRED', 'REFUNDED');

-- AlterTable
ALTER TABLE "Workspace" ADD COLUMN     "pixPaidUntil" TIMESTAMP(3),
ADD COLUMN     "pixReminderSentFor" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "PixPayment" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "status" "PixStatus" NOT NULL DEFAULT 'PENDING',
    "amountCents" INTEGER NOT NULL,
    "months" INTEGER NOT NULL DEFAULT 1,
    "qrCode" TEXT NOT NULL,
    "qrCodeBase64" TEXT NOT NULL,
    "ticketUrl" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "paidAt" TIMESTAMP(3),
    "periodEnd" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PixPayment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PixPayment_externalId_key" ON "PixPayment"("externalId");

-- CreateIndex
CREATE INDEX "PixPayment_workspaceId_status_idx" ON "PixPayment"("workspaceId", "status");

-- CreateIndex
CREATE INDEX "PixPayment_status_expiresAt_idx" ON "PixPayment"("status", "expiresAt");

-- AddForeignKey
ALTER TABLE "PixPayment" ADD CONSTRAINT "PixPayment_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

