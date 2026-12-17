-- Mídia apagada por prazo (post com erro parado há 30 dias)
ALTER TABLE "Media" ADD COLUMN "expiredAt" TIMESTAMP(3);
