import type { PlanTier } from "@/generated/prisma/enums";

// Para quem indicar: a situação da pessoa, o plano que costuma servir e uma mensagem pronta.
// Usado na página pública (/afiliados) e no painel do afiliado, onde a mensagem já sai com o link dele.
export type Pitch = { id: string; who: string; pain: string; answer: string; tier: PlanTier; message: string };

export const LINK_PLACEHOLDER = "postador.site/r/seu-link";
export const withLink = (message: string, link: string) => message.replace("{link}", link);

export function pitchesFor(p: { networks: number; trialDays: number; aiCompanies: number; agencyCompanies: number }): Pitch[] {
  return [
    {
      id: "loja", who: "Loja ou restaurante do bairro", tier: "PRO",
      pain: "Posta no Instagram e deixa as outras redes paradas.",
      answer: `A foto é enviada uma vez e sai em até ${p.networks} redes, no horário escolhido.`,
      message: `Oi! Vi que a loja posta bastante no Instagram. Conheço uma ferramenta que publica a mesma foto nas outras redes também, na hora que você marcar. Dá para testar ${p.trialDays} dias sem cartão. Este é o meu link de indicação: {link}`,
    },
    {
      id: "salao", who: "Salão, clínica ou estúdio", tier: "PRO",
      pain: "Só lembra de postar quando a agenda esvazia.",
      answer: "Em um dia tranquilo, ela deixa os posts do mês agendados no calendário.",
      message: `Oi! Sabe quando a semana aperta e ninguém posta nada? Com o Postador.site você agenda o mês inteiro num dia só e ele publica na hora certa. Teste ${p.trialDays} dias sem cartão pelo meu link de indicação: {link}`,
    },
    {
      id: "corretor", who: "Corretor ou vendedor", tier: "PRO",
      pain: "Repete o mesmo anúncio em cada aplicativo.",
      answer: "O anúncio é montado uma vez, com a legenda ajustada para cada rede.",
      message: `Oi! Você ainda sobe o mesmo anúncio em cada rede, um por um? Dá para enviar uma vez só e publicar em todas. O teste é de ${p.trialDays} dias, sem cartão. Meu link de indicação: {link}`,
    },
    {
      id: "marcas", who: "Quem tem mais de uma marca", tier: "PRO_AI",
      pain: "Mistura as contas e fica sem ideia do que postar.",
      answer: `Até ${p.aiCompanies} empresas separadas no mesmo painel, com IA para criar imagens, vídeos curtos e legendas.`,
      message: `Oi! Para quem cuida de mais de uma marca, achei uma ferramenta que separa as contas de cada empresa e ainda cria imagem e legenda com IA. Tem teste sem cartão. Meu link de indicação: {link}`,
    },
    {
      id: "agencia", who: "Social media ou agência", tier: "AGENCY",
      pain: "Troca de login o dia todo e corre atrás de aprovação.",
      answer: `Até ${p.agencyCompanies} clientes no mesmo painel, com acesso para a equipe e aprovação dos posts pelo cliente.`,
      message: `Oi! Você que cuida das redes de vários clientes: o Postador.site junta todos num painel só, com acesso para a equipe, e o cliente aprova o post antes de sair. Tem teste sem cartão. Meu link de indicação: {link}`,
    },
  ];
}
