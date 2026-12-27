import Link from "next/link";
import { AdminNav } from "@/components/AdminNav";
import { Logo } from "@/components/Logo";
import { SignOutButton } from "@/components/SignOutButton";
import { getAdminSession } from "@/lib/admin-session";
import { countOpenTickets } from "@/lib/tickets";

export const metadata = { title: "Administração", robots: { index: false, follow: false } };

// Só e-mails de ADMIN_EMAILS chegam aqui; os demais recebem "página não encontrada".
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user } = await getAdminSession();
  const openTickets = await countOpenTickets();
  return (
    <div className="flex min-h-full flex-1 flex-col md:flex-row">
      <div className="bg-night md:w-64 md:flex-none">
        <aside className="flex flex-col gap-5 px-4 py-5 text-white md:sticky md:top-0 md:h-screen md:overflow-y-auto">
          <div className="flex items-center justify-between gap-3 px-1">
            <Logo onDark href="/admin" />
          </div>
          <span className="mx-1 w-fit rounded-full bg-red-500/20 px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-red-200">Administração</span>
          <AdminNav openTickets={openTickets} />
          <div className="mt-auto flex flex-col gap-3 px-1 text-sm">
            <Link href="/app" className="text-white/60 hover:text-white">← Voltar ao painel do cliente</Link>
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-white/80">{user.email}</span>
              <SignOutButton onDark />
            </div>
          </div>
        </aside>
      </div>
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 md:px-9">{children}</main>
    </div>
  );
}
