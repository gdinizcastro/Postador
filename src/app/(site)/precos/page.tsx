import { Faq } from "@/components/site/Faq";
import { PlansSection } from "@/components/site/PlansSection";

export const metadata = { title: "Planos e preços" };

export default function Precos() {
  return (
    <>
      <PlansSection title="Planos simples, sem fidelidade" as="h1" />
      <Faq />
    </>
  );
}
