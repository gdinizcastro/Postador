import Link from "next/link";
import { TicketForm } from "@/components/tickets/TicketForm";
import { requireWorkspace } from "@/lib/session";
import { openPanelTicketAction } from "./actions";

export const metadata = { title: "Suporte" };

export default async function Page() {
  const { user } = await requireWorkspace();
  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-semibold">Suporte</h1>
      <p className="mt-2 text-sm text-black/60">
        Conte o que você precisa. Respondemos em até 2 dias úteis no seu e-mail (<strong>{user.email}</strong>). Os dados da sua conta já vão junto.
      </p>
      <section className="mt-6 rounded-3xl border border-black/10 bg-white p-6 md:p-8">
        <TicketForm action={openPanelTicketAction} />
      </section>
      <p className="mt-4 text-sm text-black/60">
        Muita coisa já está explicada na <Link href="/documentacao" target="_blank" className="text-brand underline">Documentação</Link>.
      </p>
    </div>
  );
}
