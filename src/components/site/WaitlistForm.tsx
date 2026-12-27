"use client";

import { useActionState, useEffect } from "react";
import { joinWaitlistAction, type WaitlistState } from "@/app/en/actions";
import { IconCheck } from "./icons";

type Option = { value: string; label: string };

const input = "w-full rounded-xl border border-black/15 bg-white px-4 py-3 text-[15px] outline-none focus:border-brand";

// Formulário da lista de espera (/en). Guarda de onde a pessoa veio (utm_source ou ref) para medir os anúncios.
export function WaitlistForm({ businessTypes, brandRanges, networks }: { businessTypes: Option[]; brandRanges: string[]; networks: Option[] }) {
  const [state, action, pending] = useActionState<WaitlistState, FormData>(joinWaitlistAction, { status: "idle" });
  const submit = (form: FormData) => {
    const q = new URLSearchParams(window.location.search);
    form.set("source", (q.get("utm_source") ?? q.get("ref") ?? "").slice(0, 80));
    return action(form);
  };
  useEffect(() => {
    if (state.status !== "ok") return;
    const w = window as unknown as { dataLayer?: unknown[] };
    (w.dataLayer ??= []).push({ event: "waitlist_signup", language: "en" });
  }, [state]);

  if (state.status === "ok") {
    return (
      <div role="status" className="rounded-3xl bg-white p-8 text-center text-ink">
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-go text-night"><IconCheck className="size-7" /></span>
        <h3 className="mt-5 text-2xl font-black">You&apos;re on the list!</h3>
        <p className="mt-2 text-black/65">{state.message ?? "Thanks for your interest. We'll email you as soon as Postador.site opens in English, with early-access details."}</p>
      </div>
    );
  }

  return (
    <form action={submit} className="flex flex-col gap-4 rounded-3xl bg-white p-6 text-ink md:p-8">
      <div aria-hidden className="absolute -left-[9999px]">
        <label>Website <input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm font-semibold">Email *
          <input name="email" type="email" required autoComplete="email" placeholder="you@company.com" className={input} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">Name
          <input name="name" autoComplete="name" placeholder="Your name" className={input} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">Country
          <input name="country" autoComplete="country-name" placeholder="e.g. United States" className={input} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">You are a…
          <select name="businessType" defaultValue="" className={input}>
            <option value="">Choose one</option>
            {businessTypes.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </label>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-semibold">How many brands do you post for?</legend>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {brandRanges.map((b) => (
            <label key={b} className="cursor-pointer rounded-full border border-black/15 px-4 py-2 text-sm has-[:checked]:border-brand has-[:checked]:bg-brand has-[:checked]:text-white">
              <input type="radio" name="brands" value={b} className="sr-only" />{b}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-semibold">Which networks do you use?</legend>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {networks.map((n) => (
            <label key={n.value} className="cursor-pointer rounded-full border border-black/15 px-4 py-2 text-sm has-[:checked]:border-brand has-[:checked]:bg-brand has-[:checked]:text-white">
              <input type="checkbox" name="networks" value={n.value} className="sr-only" />{n.label}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">Anything you&apos;d like us to know? <span className="font-normal text-black/50">(optional)</span>
        <textarea name="message" rows={3} maxLength={1000} placeholder="What would make Postador.site perfect for you?" className={input} />
      </label>
      {state.status === "error" && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{state.message}</p>}
      <button disabled={pending} className="cta rounded-2xl bg-brand px-8 py-4 text-lg font-black tracking-wide text-white hover:bg-brand-dark disabled:opacity-60">
        {pending ? "Joining…" : "JOIN THE WAITLIST"}
      </button>
      <p className="text-center text-xs text-black/50">No spam. We&apos;ll only email you about the English launch. You can ask us to remove your email at any time.</p>
    </form>
  );
}
