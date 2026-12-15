import Image from "next/image";
import Link from "next/link";

/** Ícone oficial do app (o mesmo enviado ao TikTok/Meta/Google). Mantenha igual ao favicon (src/app/icon.png). */
export function AppIcon({ size = 32, className = "" }: { size?: number; className?: string }) {
  return (
    <Image
      src="/postador-icone.png"
      alt="Ícone do Postador.site"
      width={size}
      height={size}
      priority
      className={`rounded-lg ${className}`}
    />
  );
}

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 text-lg font-semibold tracking-tight">
      <AppIcon size={32} />
      <span>
        Postador<span className="text-brand">.site</span>
      </span>
    </Link>
  );
}
