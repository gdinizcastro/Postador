import { IconDownload, IconWindows } from "@/components/site/icons";
import { WINDOWS_APP } from "@/lib/desktop";

// Botão "Baixar para Windows" (link fixo /download/windows).
export function WindowsDownload({ dark = true }: { dark?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <a href={WINDOWS_APP.href} className={`inline-flex items-center gap-2.5 rounded-2xl px-6 py-3.5 text-lg font-extrabold ${dark ? "bg-white text-ink hover:bg-white/90" : "bg-[#0078D4] text-white hover:bg-[#0067B8]"}`}>
        <IconWindows className="size-5" /> Baixar para Windows <IconDownload className="size-5" />
      </a>
      <span className={`text-sm ${dark ? "text-white/60" : "text-black/55"}`}>Versão {WINDOWS_APP.version} · Windows 10 e 11 · {WINDOWS_APP.sizeMB} MB</span>
    </div>
  );
}
