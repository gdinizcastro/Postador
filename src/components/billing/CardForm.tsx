"use client";

// Formulário de cartão do Mercado Pago (Card Payment Brick) dentro do próprio site.
// O número do cartão é digitado em campos do Mercado Pago e vira um token: ele nunca passa pelo
// nosso servidor. Quem paga não precisa ter conta no Mercado Pago.
import { CardPayment, initMercadoPago } from "@mercadopago/sdk-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { CardResult, CardSubmit } from "@/app/(pt)/app/plano/actions";

let initialized = "";
// O SDK do Mercado Pago só pode ser iniciado uma vez por chave (e só no navegador).
function ensureInit(publicKey: string) {
  if (typeof window === "undefined" || initialized === publicKey) return;
  initMercadoPago(publicKey, { locale: "pt-BR" });
  initialized = publicKey;
}

export function CardForm({
  publicKey, amount, email, submitLabel, action, successUrl, extra,
}: {
  publicKey: string;
  amount: number;
  email: string;
  submitLabel: string;
  action: (d: CardSubmit) => Promise<CardResult>;
  successUrl: string;
  extra?: Pick<CardSubmit, "plano" | "ciclo" | "pacotes">; // o que foi escolhido no checkout
}) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  ensureInit(publicKey);
  return (
    <div>
      {error && <p role="alert" className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {!ready && <p className="py-6 text-center text-sm text-black/50">Carregando o formulário seguro do Mercado Pago…</p>}
      <CardPayment
        initialization={{ amount, payer: { email } }}
        customization={{
          // Assinatura mensal: só cartão de crédito, sem parcelas.
          paymentMethods: { maxInstallments: 1, types: { excluded: ["debit_card"] } },
          visual: { texts: { formSubmit: submitLabel }, style: { theme: "default" } },
        }}
        onReady={() => setReady(true)}
        onError={(e) => console.error("[mercadopago] formulário de cartão", e)}
        onSubmit={async (form, info) => {
          setError(null);
          const r = await action({
            ...extra,
            token: form.token,
            email: form.payer?.email,
            brand: form.payment_method_id,
            lastFour: info?.lastFourDigits,
          });
          if (!r.ok) {
            setError(r.error);
            return;
          }
          router.push(successUrl);
          router.refresh();
        }}
      />
    </div>
  );
}
