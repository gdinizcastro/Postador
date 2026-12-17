"use client";

import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export function SignOutButton({ onDark = false }: { onDark?: boolean }) {
  const router = useRouter();
  return (
    <button
      onClick={async () => { await authClient.signOut(); router.push("/"); }}
      className={`text-sm ${onDark ? "text-white/60 hover:text-white" : "text-black/60 hover:text-black"}`}
    >
      Sair
    </button>
  );
}
