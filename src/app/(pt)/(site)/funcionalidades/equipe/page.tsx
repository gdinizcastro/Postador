import { notFound } from "next/navigation";
import { FeaturePage } from "@/components/site/features/FeaturePage";
import { AccessVisual, ApprovalHero, ClientPageVisual, RemindersVisual, RolesVisual } from "@/components/site/features/visuals/equipe";
import { APPROVAL_CHANNELS, MAX_APPROVERS, WHATSAPP_APPROVALS_LIVE } from "@/lib/approvals-shared";
import { AGENCY_ENABLED, TIERS, TRIAL_DAYS } from "@/lib/plans";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Equipe e aprovação de posts pelo cliente",
  description: `Trabalhe em equipe com permissões por pessoa e deixe seu cliente aprovar cada post ${APPROVAL_CHANNELS} antes de publicar. Plano Agência do Postador.site.`,
  path: "/funcionalidades/equipe",
});

// Só existe junto com o plano Agência (AGENCY_ENABLED). Antes disso, a página dá 404 e some do menu.
export default function EquipePage() {
  if (!AGENCY_ENABLED) notFound();
  const agency = TIERS.AGENCY;
  return (
    <FeaturePage
      slug="equipe"
      eyebrow="Para agências"
      title={<>Sua equipe trabalhando junto e <span className="text-brand-light">o cliente aprovando os posts.</span></>}
      lead={`Convide quem trabalha com você, decida o que cada pessoa pode fazer e mande cada post para o cliente aprovar ${APPROVAL_CHANNELS}. Nada é publicado sem o ok dele.`}
      hero={<ApprovalHero whatsapp={WHATSAPP_APPROVALS_LIVE} />}
      badge={`Disponível no plano ${agency.label}`}
      blocks={[
        {
          kicker: "Equipe",
          title: `Até ${agency.maxTeamMembers} pessoas na mesma conta`,
          text: "Cada pessoa entra com o próprio login, por convite. Você escolhe o papel de cada uma e pode mudar ou tirar o acesso quando quiser.",
          bullets: [
            "Administrador: faz tudo, menos pagar ou cancelar o plano",
            "Editor: cria, agenda e usa a IA, sem mexer em empresas, redes ou equipe",
            "Leitor: só acompanha os posts e o calendário",
          ],
          visual: <RolesVisual max={agency.maxTeamMembers} />,
        },
        {
          kicker: "Acesso por empresa",
          title: "Cada pessoa vê só os clientes dela",
          text: "Por padrão, quem entra vê todas as empresas. Se preferir, escolha quais empresas cada pessoa pode ver: o resto fica escondido para ela.",
          visual: <AccessVisual />,
        },
        {
          kicker: "Aprovação do cliente",
          title: "O cliente aprova pelo celular, sem login",
          text: `Ligue a aprovação na empresa e cadastre até ${MAX_APPROVERS} aprovadores do cliente, com nome, e-mail e WhatsApp. Eles não ocupam vagas da equipe. A cada post, recebem um link para ver como vai ficar e aprovar ou pedir ajuste.`,
          bullets: [WHATSAPP_APPROVALS_LIVE ? "Aviso por e-mail e WhatsApp" : "Aviso por e-mail (WhatsApp em breve)", "Pedido de ajuste com comentário para a equipe", "Editou a legenda? O post volta para aprovação", "WhatsApp pela API oficial da Meta, sem risco de banimento"],
          visual: <ClientPageVisual />,
        },
        {
          kicker: "Sem surpresas",
          title: "Lembretes automáticos e nada sai sem ok",
          text: "Se o cliente não responder, o Postador.site lembra 24 horas e 2 horas antes. Sem aprovação até a hora marcada, o post fica retido e sua equipe é avisada. Quando o cliente aprovar, você escolhe a nova data.",
          visual: <RemindersVisual whatsapp={WHATSAPP_APPROVALS_LIVE} />,
        },
      ]}
      steps={[
        { t: "Convide sua equipe", d: "Mande o convite por e-mail e escolha o papel e as empresas de cada pessoa." },
        { t: "Ligue a aprovação no cliente", d: "Cadastre quem aprova os posts daquela empresa." },
        { t: "Agende e espere o ok", d: "O cliente aprova pelo link e o post sai na hora marcada." },
      ]}
      faq={[
        { q: "Em qual plano está a equipe e a aprovação?", a: `No plano ${agency.label}, com até ${agency.maxTeamMembers} pessoas na equipe (contando você) e ${agency.maxCompanies} empresas. Dá para testar grátis por ${TRIAL_DAYS.AGENCY} dias, sem cartão.` },
        { q: "O cliente precisa criar conta no Postador.site?", a: `Não. Ele recebe um link ${APPROVAL_CHANNELS} e aprova ou pede ajuste direto pelo celular.` },
        { q: "Os aprovadores contam como pessoas da equipe?", a: `Não. As ${agency.maxTeamMembers} vagas são só para quem trabalha no painel. Os aprovadores ficam em cada empresa, até ${MAX_APPROVERS} por empresa.` },
        { q: "O WhatsApp pode ser banido?", a: "Não. Os avisos saem pela API oficial do WhatsApp (da Meta), com mensagens aprovadas por ela, e não por aplicativos não oficiais que correm risco de bloqueio. E você não precisa usar o seu número: as mensagens saem pelo número do Postador.site." },
        { q: "E se o cliente não responder a tempo?", a: "O post não é publicado: fica retido e sua equipe recebe um aviso. Quando o cliente aprovar, vocês escolhem publicar agora ou em outra data." },
        { q: "Posso usar a aprovação só em alguns clientes?", a: "Pode. A aprovação é ligada empresa por empresa. Nas outras, os posts saem direto na hora marcada." },
      ]}
      closing="Organize sua equipe e seus clientes no mesmo lugar."
    />
  );
}
