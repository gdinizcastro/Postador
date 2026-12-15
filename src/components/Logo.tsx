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

/** Logo completo (símbolo + "Postador"). */
export function Logo() {
  return (
    <Link href="/" className="flex items-center" aria-label="Postador.site — início">
      <Image src="/postador-logo.png" alt="Postador.site" width={153} height={40} priority className="h-10 w-auto" />
    </Link>
  );
}
