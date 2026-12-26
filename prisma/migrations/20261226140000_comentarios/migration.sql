-- Primeiro comentário automático de cada destino (enviado logo depois de publicar)
ALTER TABLE "PostTarget" ADD COLUMN "firstComment" TEXT,
ADD COLUMN "firstCommentStatus" "TargetStatus",
ADD COLUMN "firstCommentError" TEXT,
ADD COLUMN "firstCommentAttempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "firstCommentNextAt" TIMESTAMP(3);

CREATE INDEX "PostTarget_firstCommentStatus_firstCommentNextAt_idx" ON "PostTarget"("firstCommentStatus", "firstCommentNextAt");
