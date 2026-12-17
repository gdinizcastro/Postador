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
export function Logo({ onDark = false, href = "/" }: { onDark?: boolean; href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5" aria-label="Postador.site — início">
      {onDark ? (
        <>
          <span className="flex size-10 items-center justify-center rounded-xl bg-white">
            <AppIcon size={36} />
          </span>
          <span className="text-2xl font-black italic tracking-tight text-white">Postador</span>
        </>
      ) : (
        <Image src="/postador-logo.png" alt="Postador.site" width={153} height={40} priority className="h-10 w-auto" />
      )}
    </Link>
  );
}
