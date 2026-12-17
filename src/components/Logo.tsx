import Image from "next/image";
import Link from "next/link";

/**
 * Ícone oficial do app: o símbolo do logo (calendário + avião de papel).
 * É o mesmo do favicon (src/app/icon.png) e o enviado ao TikTok/Meta/Google — mantenha tudo igual.
 */
export function AppIcon({ size = 32, className = "" }: { size?: number; className?: string }) {
  return (
    <Image src="/postador-icone.png" alt="Ícone do Postador.site" width={size} height={size} priority className={className} />
  );
}

/**
 * Logo completo. Em fundo claro usa a imagem oficial (símbolo + "Postador" grafite).
 * Em fundo escuro (onDark) usa o símbolo num quadrado branco + "Postador" em branco, no mesmo estilo do logo.
 */
export function Logo({ onDark = false, href = "/", large = false }: { onDark?: boolean; href?: string; large?: boolean }) {
  // large: 90% maior que o normal (topo do site público, pedido do Gustavo em 17/12/2026).
  return (
    <Link href={href} className={`flex items-center ${large ? "gap-4" : "gap-2.5"}`} aria-label="Postador.site — início">
      {onDark ? (
        <>
          <span className={`flex items-center justify-center bg-white ${large ? "size-[76px] rounded-[22px]" : "size-10 rounded-xl"}`}>
            <AppIcon size={large ? 68 : 36} />
          </span>
          <span className={`font-black italic tracking-tight text-white ${large ? "text-[2.85rem] leading-none" : "text-2xl"}`}>Postador</span>
        </>
      ) : (
        <Image src="/postador-logo.png" alt="Postador.site" width={large ? 291 : 153} height={large ? 76 : 40} priority className={large ? "h-[76px] w-auto" : "h-10 w-auto"} />
      )}
    </Link>
  );
}
