-- Quem estava sem plano (teste ou assinatura acabou) passa para o plano Grátis.
UPDATE "Workspace" SET "plan" = 'FREE' WHERE "plan" = 'INACTIVE';
