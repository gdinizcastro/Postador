import { Logo } from "@/components/Logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-6 py-16">
      <Logo />
      <div className="mt-8 w-full max-w-sm rounded-2xl border border-black/10 bg-white p-8">{children}</div>
    </main>
  );
}
