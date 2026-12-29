"use client";

import { useState } from "react";
import { formatCents, MIN_PAYOUT_CENTS, PAYOUT_DAY } from "@/lib/affiliates-shared";

export type EarningPlan = { id: string; label: string; monthly: number; yearly: number }; // comissão por cliente, em centavos

const pill = "cursor-pointer rounded-2xl border-2 border-white/30 px-4 py-3 text-center transition-colors hover:border-white/70 has-checked:border-white has-checked:bg-white has-checked:text-brand has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-white";

export function EarningsSimulator({ plans }: { plans: EarningPlan[] }) {
  const [clients, setClients] = useState(5);
  const [planId, setPlanId] = useState(plans[0].id);
  const [cycle, setCycle] = useState<"monthly" | "yearly">("monthly");
  const plan = plans.find((p) => p.id === planId) ?? plans[0];
  const total = clients * plan[cycle];
  return (
    <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
      <div className="space-y-8">
        <div>
          <div className="flex items-baseline justify-between gap-4">
            <label htmlFor="sim-clientes" className="text-lg font-bold">Clientes que assinam</label>
            <output htmlFor="sim-clientes" className="text-3xl font-black tabular-nums">{clients}</output>
          </div>
          <input id="sim-clientes" type="range" min={1} max={30} value={clients} onChange={(e) => setClients(Number(e.target.value))} className="mt-1 h-11 w-full cursor-pointer accent-white" />
        </div>
        <fieldset>
          <legend className="text-lg font-bold">Plano que eles escolhem</legend>
          <div className="mt-3 grid grid-cols-3 gap-2.5">
            {plans.map((p) => (
              <label key={p.id} className={pill}>
                <input type="radio" name="sim-plano" checked={p.id === plan.id} onChange={() => setPlanId(p.id)} className="sr-only" />
                <span className="block font-extrabold">{p.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="text-lg font-bold">Como eles pagam</legend>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            {([["monthly", "Por mês", "você ganha a 2ª mensalidade"], ["yearly", "Por ano", "você ganha 2 mensalidades"]] as const).map(([v, l, d]) => (
              <label key={v} className={pill}>
                <input type="radio" name="sim-ciclo" checked={cycle === v} onChange={() => setCycle(v)} className="sr-only" />
                <span className="block font-extrabold">{l}</span>
                <span className="block text-sm">{d}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      <div aria-live="polite">
        <p className="text-xl font-bold">Você recebe, ao todo</p>
        <p className="mt-1 whitespace-nowrap text-[clamp(2.75rem,8.5vw,5.5rem)] font-black leading-none tracking-tight tabular-nums">{formatCents(total)}</p>
        <p className="mt-4 text-lg">{clients} {clients === 1 ? "cliente" : "clientes"} no {plan.label}, {formatCents(plan[cycle])} por cliente.</p>
        <p className="mt-2 text-lg">
          {total < MIN_PAYOUT_CENTS
            ? `Abaixo de ${formatCents(MIN_PAYOUT_CENTS)}, o valor fica guardado e soma com as próximas comissões.`
            : `Já passa do mínimo de ${formatCents(MIN_PAYOUT_CENTS)} e entra no Pix do dia ${PAYOUT_DAY}, depois de liberado.`}
        </p>
      </div>
    </div>
  );
}
