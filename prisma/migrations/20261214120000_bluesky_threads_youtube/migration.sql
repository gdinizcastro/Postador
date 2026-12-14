-- AlterEnum
ALTER TYPE "Platform" ADD VALUE 'BLUESKY';
ALTER TYPE "Platform" ADD VALUE 'THREADS';
ALTER TYPE "Platform" ADD VALUE 'YOUTUBE';

-- AlterTable
ALTER TABLE "SocialAccount" ADD COLUMN     "serviceUrl" TEXT;
