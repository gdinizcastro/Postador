// Pacote de créditos do X à venda. Separado de x-credits.ts porque as páginas públicas também usam
// (sem banco de dados). Lido do ambiente, como os preços dos planos.
export const X_PACK = {
  credits: Number(process.env.X_PACK_CREDITS || 1000),
  priceBRL: Number(process.env.X_PACK_PRICE_BRL || 25),
  max: 10, // pacotes por compra
};
