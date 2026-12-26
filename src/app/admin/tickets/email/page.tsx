import Link from "next/link";
import { Flash } from "@/components/Flash";
import { CopyCode } from "@/components/tickets/CopyCode";
import { requireAdmin } from "@/lib/admin-session";
import { env } from "@/lib/env";
import { formatDateTime } from "@/lib/format";
import { getTicketSettings } from "@/lib/tickets";
import { workerCode } from "@/lib/tickets/worker-code";
import { setCopyToAction } from "../actions";

export const metadata = { title: "Receber por e-mail" };
export const dynamic = "force-dynamic";

// Passo a passo para os e-mails de contato@ virarem tickets (Email Worker da Cloudflare).
export default async function Page({ searchParams }: PageProps<"/admin/tickets/email">) {
  await requireAdmin();
  const [q, s] = await Promise.all([searchParams, getTicketSettings()]);
  return (
    <div className="max-w-3xl">
      <Link href="/admin/tickets" className="text-sm text-black/55 hover:text-brand">← Tickets</Link>
      <h1 className="mt-2 text-2xl font-bold">Receber por e-mail</h1>
      <p className="mt-2 text-sm text-black/60">
        Faz cada e-mail enviado para <strong>{env.EMAIL_FROM}</strong> virar um ticket. Uma cópia continua chegando na caixa de entrada que você escolher.
      </p>
      <p className="mt-2 text-sm text-black/60">
        A confirmação automática e o aviso para a administração só saem quando a pessoa é cliente ou já conversou com você. E-mail de desconhecido não gasta envios do Brevo: ele aparece em Tickets e na cópia.
      </p>
      <p className={`mt-4 rounded-lg p-3 text-sm ${s.lastInboundAt ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900"}`}>
        {s.lastInboundAt ? `Funcionando. Último e-mail recebido em ${formatDateTime(s.lastInboundAt)}.` : "Nenhum e-mail recebido ainda. Siga os passos abaixo para ligar."}
      </p>
      <Flash ok={q.ok} erro={q.erro} />

      <section className="mt-6 rounded-2xl border border-black/10 bg-white p-5">
        <h2 className="font-semibold">1. Quem recebe a cópia</h2>
        <p className="mt-1 text-sm text-black/60">Use o e-mail que já recebe as mensagens de {env.EMAIL_FROM} hoje. Ele precisa estar verificado na Cloudflare, em Email Routing › Destination addresses.</p>
        <form action={setCopyToAction} className="mt-3 flex flex-wrap gap-2">
          <input name="copyTo" type="email" required defaultValue={s.copyTo ?? ""} aria-label="E-mail que recebe a cópia" className="min-w-0 flex-1 rounded-xl border border-black/15 px-3 py-2 text-sm" />
          <button className="rounded-xl bg-night px-4 py-2 text-sm font-semibold text-white">Salvar</button>
        </form>
      </section>

      {s.copyTo && (
        <section className="mt-6 rounded-2xl border border-black/10 bg-white p-5">
          <h2 className="font-semibold">2. Ligar na Cloudflare</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm">
            <li>Em <strong>Workers &amp; Pages</strong>, crie um Worker, apague o código de exemplo, cole o código abaixo e publique (<strong>Deploy</strong>).</li>
            <li>Abra o domínio, depois <strong>Email Routing › Routing rules</strong>, e edite a regra de <strong>{env.EMAIL_FROM}</strong>.</li>
            <li>Em <strong>Action</strong>, escolha <strong>Send to a Worker</strong>. Em <strong>Destination</strong>, escolha o Worker que você criou.</li>
            <li>Mande um e-mail de teste de outro endereço. Ele aparece em Tickets em poucos segundos, e a cópia chega na sua caixa.</li>
          </ol>
          <p className="mt-3 mb-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">O código contém uma chave secreta. Cole só na Cloudflare e não mande para ninguém.</p>
          <CopyCode code={workerCode(s.copyTo)} />
          <p className="mt-3 text-sm text-black/60">Para voltar a ser como antes, troque a Action da regra para <strong>Send to an email</strong>.</p>
        </section>
      )}
    </div>
  );
}
