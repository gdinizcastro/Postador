-- Oferta com desconto (página de anúncios: 50% off nos 3 primeiros meses do Pro)
ALTER TABLE "Workspace" ADD COLUMN "promoCode" TEXT;
ALTER TABLE "Workspace" ADD COLUMN "promoMonthsLeft" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Subscription" ADD COLUMN "promoMonths" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Subscription" ADD COLUMN "promoFullPriceAt" TIMESTAMP(3);
ALTER TABLE "PixPayment" ADD COLUMN "promo" BOOLEAN NOT NULL DEFAULT false;
