import { Geist } from "next/font/google";
import Script from "next/script";
import "@/app/globals.css";

// Google Tag Manager (contêiner do Postador). Carrega em todas as páginas.
const GTM_ID = "GTM-P23TPC8J";

const sans = Geist({ variable: "--font-sans", subsets: ["latin"] });

// <html> e <body> de todas as páginas. O idioma muda por layout raiz: (pt) em português, en em inglês.
export function RootDocument({ lang, children }: { lang: "pt-BR" | "en"; children: React.ReactNode }) {
  return (
    <html lang={lang} className={`${sans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <noscript>
          <iframe
            src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`}
            height="0"
            width="0"
            style={{ display: "none", visibility: "hidden" }}
          />
        </noscript>
        {children}
        <Script id="google-tag-manager" strategy="afterInteractive">
          {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());
(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${GTM_ID}');`}
        </Script>
      </body>
    </html>
  );
}
