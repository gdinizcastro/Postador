import Link from "next/link";
import { IconAlert } from "@/components/site/icons";
import { awaitingConfirmation } from "@/lib/confirmations";
import { db } from "@/lib/db";
import { companyWhere, type WorkspaceCtx } from "@/lib/session";
import { can } from "@/lib/team-shared";

// Aviso no painel: posts do TikTok que só saem depois de a pessoa confirmar.
export async function ConfirmBanner({ ctx }: { ctx: WorkspaceCtx }) {
  if (!can(ctx.role, "publish")) return null;
  const n = await db.postTarget.count({ where: awaitingConfirmation(companyWhere(ctx)) });
  if (!n) return null;
  return (
    <div className="my-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">
      <p className="flex items-center gap-2"><IconAlert className="size-4 flex-none" />
        <span><strong>{n === 1 ? "1 post do TikTok espera" : `${n} posts do TikTok esperam`} a sua confirmação</strong> para sair.</span></p>
      <Link href="/app/confirmar" className="rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-600">Ver e confirmar</Link>
    </div>
  );
}
