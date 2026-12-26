-- AlterEnum
ALTER TYPE "TicketStatus" ADD VALUE 'FILTERED';

-- CreateTable
CREATE TABLE "TicketSender" (
    "address" TEXT NOT NULL,
    "allow" BOOLEAN NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TicketSender_pkey" PRIMARY KEY ("address")
);

