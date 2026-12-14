import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import { networksText } from "@/lib/features";

const sans = Geist({ variable: "--font-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Postador.site · Publique em todas as redes de um lugar só", template: "%s · Postador.site" },
  description: `Agende e publique fotos e vídeos no ${networksText(["INSTAGRAM", "FACEBOOK", "TIKTOK", "YOUTUBE", "PINTEREST", "THREADS", "BLUESKY", "X"])}, de forma independente em cada rede.`,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${sans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
