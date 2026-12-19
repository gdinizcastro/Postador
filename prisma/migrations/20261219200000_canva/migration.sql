-- CreateTable
CREATE TABLE "CanvaConnection" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "canvaUserId" TEXT NOT NULL,
    "canvaTeamId" TEXT NOT NULL,
    "accessToken" TEXT NOT NULL,
    "refreshToken" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CanvaConnection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CanvaDesign" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "companyId" TEXT,
    "caption" TEXT,
    "sourceMediaId" TEXT,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "designId" TEXT,
    "correlationState" TEXT NOT NULL,
    "resultMediaId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CanvaDesign_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CanvaConnection_userId_key" ON "CanvaConnection"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "CanvaDesign_correlationState_key" ON "CanvaDesign"("correlationState");

-- CreateIndex
CREATE INDEX "CanvaDesign_userId_idx" ON "CanvaDesign"("userId");

-- AddForeignKey
ALTER TABLE "CanvaConnection" ADD CONSTRAINT "CanvaConnection_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CanvaDesign" ADD CONSTRAINT "CanvaDesign_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CanvaDesign" ADD CONSTRAINT "CanvaDesign_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
