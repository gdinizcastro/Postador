import { z } from "zod";

// Validação central das variáveis de ambiente (falha cedo se faltar algo essencial).
const schema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().default("redis://localhost:6379"),
  PUBLIC_BASE_URL: z.string().url().default("http://localhost:3000"),
  BETTER_AUTH_SECRET: z.string().min(32),
  // Chave de 32 bytes em base64 para criptografar tokens das redes: `openssl rand -base64 32`
  TOKEN_ENCRYPTION_KEY: z.string().min(40),
  UPLOAD_DIR: z.string().default("./uploads"),
  // Servidor de arquivos (S3 compatível: Garage no VPS de arquivos). Sem S3_BUCKET, as mídias
  // ficam no disco (UPLOAD_DIR), como antes.
  S3_ENDPOINT: z.preprocess((v) => (v === "" ? undefined : v), z.string().url().optional()),
  S3_REGION: z.string().default("garage"),
  S3_BUCKET: z.preprocess((v) => (v === "" ? undefined : v), z.string().optional()),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),

  // E-mails com acesso ao painel de administração (/admin), separados por vírgula.
  // Quem ativou a verificação em duas etapas também confirma o código do app para entrar.
  ADMIN_EMAILS: z.string().default(""),
  // Monitor do servidor de arquivos: JSON com o espaço dos volumes, servido pelo Caddy de lá com token.
  STORAGE_STATUS_URL: z.preprocess((v) => (v === "" ? undefined : v), z.string().url().optional()),
  STORAGE_STATUS_TOKEN: z.string().optional(),

  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),

  META_APP_ID: z.string().optional(),
  META_APP_SECRET: z.string().optional(),
  TIKTOK_CLIENT_KEY: z.string().optional(),
  TIKTOK_CLIENT_SECRET: z.string().optional(),
  // Threads: App ID e Secret do caso de uso "Threads" (são diferentes dos da Meta).
  THREADS_APP_ID: z.string().optional(),
  THREADS_APP_SECRET: z.string().optional(),
  // YouTube: cliente OAuth do Google Cloud. Vazio = usa GOOGLE_CLIENT_ID/SECRET (login com Google).
  YOUTUBE_CLIENT_ID: z.string().optional(),
  YOUTUBE_CLIENT_SECRET: z.string().optional(),
  // Pinterest: App ID e segredo do app em developers.pinterest.com.
  PINTEREST_APP_ID: z.string().optional(),
  PINTEREST_APP_SECRET: z.string().optional(),
  // Acesso Trial só publica no Sandbox. Depois do acesso Standard aprovado, PINTEREST_SANDBOX=false.
  PINTEREST_SANDBOX: z.string().optional(),
  X_CLIENT_ID: z.string().optional(),
  X_CLIENT_SECRET: z.string().optional(),
  // X desligado por padrão (API paga). "true" mostra o X no site de novo. Ver src/lib/features.ts.
  X_ENABLED: z.string().optional(),

  // Insights: métricas completas que dependem de permissão aprovada em cada rede. Desligadas
  // ("true" liga), porque pedir uma permissão ainda não aprovada quebra a conexão da conta.
  // Ao ligar, os clientes precisam reconectar a conta para conceder a permissão nova.
  // Meta: read_insights (Facebook) + instagram_manage_insights (Instagram): alcance, visualizações, salvos.
  INSIGHTS_META_FULL: z.string().optional(),
  // Threads: threads_manage_insights (sem ela o Threads não mostra nenhum número).
  INSIGHTS_THREADS: z.string().optional(),
  // TikTok: video.list + user.info.stats (exige nova auditoria do app).
  INSIGHTS_TIKTOK: z.string().optional(),

  // Comentários (primeiro comentário automático e tela Comentários): "true" liga para todos, "admin" só para
  // ADMIN_EMAILS, vazio desliga. Ver src/lib/comments/config.ts.
  COMMENTS_META: z.string().optional(),
  COMMENTS_THREADS: z.string().optional(),
  COMMENTS_YOUTUBE: z.string().optional(),
  COMMENTS_BLUESKY: z.string().optional(),

  // API do Postador para clientes (/api/v1): "true" liga para o Pro + IA e o Agência, "admin" só para
  // ADMIN_EMAILS, vazio desliga. Ver src/lib/api/config.ts.
  API_ENABLED: z.string().optional(),

  // Canva (botão "Editar no Canva", Pro + IA e Agência): app da Canva Connect API em canva.com/developers.
  // Sem as duas chaves, o botão não aparece.
  CANVA_CLIENT_ID: z.string().optional(),
  CANVA_CLIENT_SECRET: z.string().optional(),

  MERCADOPAGO_ACCESS_TOKEN: z.string().optional(),
  MERCADOPAGO_WEBHOOK_SECRET: z.string().optional(),
  // Public Key (mesma tela das credenciais): o formulário de cartão no site usa para gerar o token do cartão.
  MERCADOPAGO_PUBLIC_KEY: z.string().optional(),
  // Nome que aparece na fatura do cartão (configurado na conta do Mercado Pago). Só é exibido no checkout.
  MERCADOPAGO_STATEMENT_NAME: z.preprocess((v) => (v === "" ? undefined : v), z.string().default("GC Tecnologia")),
  // Legendas com IA (API da Claude). Sem a chave, o assistente aparece desativado.
  ANTHROPIC_API_KEY: z.string().optional(),
  // Haiku é o mais econômico; para mais qualidade use claude-sonnet-5-5 ou claude-opus-5-5.
  AI_MODEL: z.preprocess((v) => (v === "" ? undefined : v), z.string().default("claude-haiku-5-5")),
  // Teto de usos por mês somando todos os clientes (trava de custo). Vazio = sem teto.
  AI_GLOBAL_MONTHLY_LIMIT: z.preprocess((v) => (v === "" ? undefined : v), z.coerce.number().int().positive().optional()),
  PRO_PRICE_BRL: z.coerce.number().default(49.9),
  PRO_AI_PRICE_BRL: z.coerce.number().default(155.9),
  AGENCY_PRICE_BRL: z.coerce.number().default(339.9),

  // Estúdio de IA (Pro + IA). Imagens (FLUX 2) e vídeos (Kling) pelo fal.ai (fal.ai/dashboard/keys,
  // com crédito na conta). Sem a chave, imagens e vídeos aparecem desativados.
  FAL_KEY: z.string().optional(),
  AI_IMAGE_MODEL: z.preprocess((v) => (v === "" ? undefined : v), z.string().default("fal-ai/flux-2")),
  AI_VIDEO_MODEL: z.preprocess((v) => (v === "" ? undefined : v), z.string().default("fal-ai/kling-video/o3/standard/text-to-video")),
  // Com fotos de referência: FLUX 2 Edit (até 4 fotos) e Kling imagem→vídeo (a foto vira o 1º quadro).
  AI_IMAGE_EDIT_MODEL: z.preprocess((v) => (v === "" ? undefined : v), z.string().default("fal-ai/flux-2/edit")),
  AI_VIDEO_IMAGE_MODEL: z.preprocess((v) => (v === "" ? undefined : v), z.string().default("fal-ai/kling-video/o3/standard/image-to-video")),
  // Análise da concorrência: Claude com busca na web (usa a mesma ANTHROPIC_API_KEY das legendas).
  AI_ANALYSIS_MODEL: z.preprocess((v) => (v === "" ? undefined : v), z.string().default("claude-opus-5-5")),

  // WhatsApp Cloud API (pedidos de aprovação do plano Agência). Token de usuário do sistema do
  // Gerenciador de Negócios com whatsapp_business_messaging; id do número em WhatsApp › Configuração da API.
  WHATSAPP_TOKEN: z.string().optional(),
  WHATSAPP_PHONE_NUMBER_ID: z.string().optional(),
  WHATSAPP_TEMPLATE_REQUEST: z.preprocess((v) => (v === "" ? undefined : v), z.string().default("postador_aprovacao")),
  WHATSAPP_TEMPLATE_REMINDER: z.preprocess((v) => (v === "" ? undefined : v), z.string().default("postador_lembrete")),
  WHATSAPP_TEMPLATE_LANG: z.preprocess((v) => (v === "" ? undefined : v), z.string().default("pt_BR")),

  // Brevo: e-mails transacionais e listas de contatos. Sem a chave, nada é enviado.
  BREVO_API_KEY: z.string().optional(),
  BREVO_LIST_FREE_ID: z.preprocess((v) => (v === "" ? undefined : v), z.coerce.number().int().positive().optional()),
  BREVO_LIST_PAID_ID: z.preprocess((v) => (v === "" ? undefined : v), z.coerce.number().int().positive().optional()),
  // Remetente: o domínio precisa estar autenticado no Brevo (registros DNS no Cloudflare).
  EMAIL_FROM: z.preprocess((v) => (v === "" ? undefined : v), z.string().email().default("contato@postador.site")),
  EMAIL_FROM_NAME: z.preprocess((v) => (v === "" ? undefined : v), z.string().default("Postador")),
});

export const env = schema.parse(process.env);
export const BASE_URL = env.PUBLIC_BASE_URL.replace(/\/+$/, "");
