import { commissionFor, formatCents } from "@/lib/affiliates-shared";
import { ACTIVE_PLATFORMS } from "@/lib/features";
import { isTierForSale, priceOf, TIERS, TRIAL_DAYS } from "@/lib/plans";
import type { PlanTier } from "@/generated/prisma/enums";
import { pitchesFor } from "./pitches";
import type { PitchView } from "./PitchPicker";

// Comissão por cliente em cada plano, em centavos (preço cheio).
export const commissionByTier = (t: PlanTier) => ({
  monthly: commissionFor("MONTHLY", Math.round(priceOf(t, "MONTHLY") * 100), 2),
  yearly: commissionFor("YEARLY", Math.round(priceOf(t, "YEARLY") * 100), 0),
});

// Só no servidor: os preços vêm do .env de lá.
export function affiliatePitches(): PitchView[] {
  return pitchesFor({ networks: ACTIVE_PLATFORMS.length, trialDays: TRIAL_DAYS.PRO, aiCompanies: TIERS.PRO_AI.maxCompanies, agencyCompanies: TIERS.AGENCY.maxCompanies })
    .filter((p) => isTierForSale(p.tier))
    .map((p) => {
      const c = commissionByTier(p.tier);
      return { ...p, plan: TIERS[p.tier].label, monthly: formatCents(c.monthly), yearly: formatCents(c.yearly) };
    });
}
