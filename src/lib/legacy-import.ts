// Converte o data/accounts.json do protótipo antigo (social-publisher) para o formato
// usado no banco. Os tokens chegam em texto puro e são criptografados ao salvar.
import type { DiscoveredAccount } from "./social/types";

type LegacyAccount = {
  id: string; platform: string; name: string; sub?: string; token: string;
  pageId?: string; igId?: string; openId?: string; refresh?: string; expiresAt?: number;
};

export function mapLegacyAccounts(raw: unknown): { accounts: DiscoveredAccount[]; errors: string[] } {
  if (!Array.isArray(raw)) return { accounts: [], errors: ["O arquivo não contém uma lista de contas."] };
  const accounts: DiscoveredAccount[] = [];
  const errors: string[] = [];
  for (const item of raw as LegacyAccount[]) {
    const label = item?.name || item?.id || "(sem nome)";
    if (!item?.token) { errors.push(`${label}: sem token`); continue; }
    const base = { name: item.name, subtitle: item.sub || undefined, accessToken: item.token };
    const refresh = { refreshToken: item.refresh || undefined, expiresAt: item.expiresAt ? new Date(item.expiresAt) : undefined };
    const idAfterColon = typeof item.id === "string" ? item.id.split(":").slice(1).join(":") : "";
    switch (item.platform) {
      case "facebook":
        accounts.push({ platform: "FACEBOOK", externalId: item.pageId || idAfterColon, ...base });
        break;
      case "instagram":
        accounts.push({ platform: "INSTAGRAM", externalId: item.igId || idAfterColon, ...base });
        break;
      case "tiktok":
        accounts.push({ platform: "TIKTOK", externalId: item.openId || idAfterColon, ...base, ...refresh });
        break;
      case "x":
        accounts.push({ platform: "X", externalId: idAfterColon, ...base, ...refresh });
        break;
      default:
        errors.push(`${label}: rede desconhecida "${item.platform}"`);
    }
  }
  return { accounts: accounts.filter((a) => a.externalId), errors };
}
