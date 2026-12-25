"use client";

import { useState } from "react";

export function CopyCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="relative">
      <button type="button" className="absolute top-3 right-3 rounded-lg bg-white px-3 py-1.5 text-sm font-semibold text-night"
        onClick={() => navigator.clipboard.writeText(code).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); })}>
        {copied ? "Copiado" : "Copiar código"}
      </button>
      <pre className="max-h-96 overflow-auto rounded-2xl bg-night p-4 pt-14 text-xs text-white/85">{code}</pre>
    </div>
  );
}
