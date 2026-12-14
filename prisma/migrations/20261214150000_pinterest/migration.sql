-- AlterEnum
ALTER TYPE "Platform" ADD VALUE 'PINTEREST';

-- AlterTable
ALTER TABLE "SocialAccount" ADD COLUMN     "destinationId" TEXT,
ADD COLUMN     "destinationName" TEXT;
