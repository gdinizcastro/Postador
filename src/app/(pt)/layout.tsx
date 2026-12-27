import { RootDocument } from "@/components/RootDocument";
import { ROOT_METADATA } from "@/lib/seo";

export const metadata = ROOT_METADATA;

// Layout raiz de tudo que é em português. A página em inglês tem o dela (src/app/en/layout.tsx), para o
// <html lang> sair certo do servidor. O grupo (pt) não aparece no endereço das páginas.
export default function PortugueseRootLayout({ children }: { children: React.ReactNode }) {
  return <RootDocument lang="pt-BR">{children}</RootDocument>;
}
