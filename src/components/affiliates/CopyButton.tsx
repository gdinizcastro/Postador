"use client";

import { useState } from "react";

export function CopyButton({ text, label = "Copiar", className = "rounded-xl bg-brand px-5 py-2.5 font-semibold text-white hover:bg-brand-dark" }: { text: string; label?: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button type="button" className={className}
      onClick={() => navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); }, () => {})}>
      <span aria-live="polite">{copied ? "Copiado" : label}</span>
    </button>
  );
}
