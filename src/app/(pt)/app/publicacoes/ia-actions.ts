"use server";

import { AiError, generateCaption, type CaptionRequest, type CaptionResult, TONES, type Tone } from "@/lib/ai-captions";
import { LimitError } from "@/lib/limits";
import { permissionError, requireWorkspace } from "@/lib/session";
import type { AiCaptionMode, Platform } from "@/generated/prisma/enums";
import { ACTIVE_PLATFORMS } from "@/lib/features";

const MODES: AiCaptionMode[] = ["GENERATE", "ADAPT", "FIX", "HASHTAGS"];
const PLATFORMS: Platform[] = ACTIVE_PLATFORMS;

export type CaptionAiState =
  | { ok: true; result: CaptionResult; used: number; limit: number }
  | { ok: false; error: string };

// Chamado pelo assistente de legendas da tela de nova publicação.
export async function captionAiAction(input: {
  mode: string;
  brief?: string;
  tone?: string;
  caption?: string;
  platforms: string[];
}): Promise<CaptionAiState> {
  const ctx = await requireWorkspace();
  const { user, workspace } = ctx;
  const denied = permissionError(ctx, "publish");
  if (denied) return { ok: false, error: denied };
  if (!MODES.includes(input.mode as AiCaptionMode)) return { ok: false, error: "Pedido inválido." };
  const req: CaptionRequest = {
    mode: input.mode as AiCaptionMode,
    brief: input.brief,
    caption: input.caption,
    tone: input.tone && input.tone in TONES ? (input.tone as Tone) : undefined,
    platforms: input.platforms.filter((p): p is Platform => PLATFORMS.includes(p as Platform)),
  };
  try {
    const { used, limit, ...result } = await generateCaption(workspace.id, user.id, req);
    return { ok: true, result, used, limit };
  } catch (e) {
    if (e instanceof AiError || e instanceof LimitError) return { ok: false, error: e.message };
    throw e;
  }
}
