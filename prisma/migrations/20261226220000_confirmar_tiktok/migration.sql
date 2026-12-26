-- Post do TikTok pedido pela API ou pelo MCP: só sai depois que a pessoa confirma no painel.
ALTER TABLE "PostTarget" ADD COLUMN "needsConfirmation" BOOLEAN NOT NULL DEFAULT false;
