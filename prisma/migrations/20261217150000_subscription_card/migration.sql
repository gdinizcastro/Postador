-- Cartão da assinatura (checkout transparente): bandeira e 4 últimos dígitos, só para exibir.
ALTER TABLE "Subscription" ADD COLUMN "cardBrand" TEXT;
ALTER TABLE "Subscription" ADD COLUMN "cardLastFour" TEXT;
