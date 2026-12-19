"use server";

import { joinWaitlist } from "@/lib/waitlist";

export type WaitlistState = { status: "idle" | "ok" | "error"; message?: string };

// Formulário da lista de espera do site em inglês. Campo "website" é armadilha para robôs (fica escondido).
export async function joinWaitlistAction(_prev: WaitlistState, form: FormData): Promise<WaitlistState> {
  if (String(form.get("website") ?? "")) return { status: "ok" };
  const str = (k: string) => (form.get(k) == null ? undefined : String(form.get(k)));
  try {
    const r = await joinWaitlist({
      email: str("email") ?? "",
      name: str("name"),
      country: str("country"),
      businessType: str("businessType") as never,
      brands: str("brands") as never,
      networks: form.getAll("networks").map(String),
      message: str("message"),
      source: str("source"),
    });
    if (!r.ok) return { status: "error", message: r.error };
    return { status: "ok", message: r.isNew ? undefined : "You were already on the list. We updated your details." };
  } catch (e) {
    console.error("[waitlist] falha ao salvar", e);
    return { status: "error", message: "Something went wrong. Please try again in a moment." };
  }
}
