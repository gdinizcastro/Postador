// Dados estruturados (schema.org) para o Google. O "<" é trocado para o texto nunca fechar a tag <script>.
export function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
