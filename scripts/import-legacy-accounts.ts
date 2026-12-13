// Importa o data/accounts.json do protótipo antigo para uma empresa do banco.
// Uso: npm run import:legacy -- caminho/para/accounts.json <companyId>
// Ferramenta de administração: não aplica os limites do plano.
import fs from "node:fs";
import { db } from "@/lib/db";
import { mapLegacyAccounts } from "@/lib/legacy-import";
import { saveDiscoveredAccounts } from "@/lib/social";

async function main() {
  const [file, companyId] = process.argv.slice(2);
  if (!file || !companyId) {
    console.error("Uso: npm run import:legacy -- <accounts.json> <companyId>");
    process.exit(1);
  }
  const company = await db.company.findUnique({ where: { id: companyId } });
  if (!company) throw new Error(`Empresa ${companyId} não encontrada.`);
  const { accounts, errors } = mapLegacyAccounts(JSON.parse(fs.readFileSync(file, "utf8")));
  await saveDiscoveredAccounts(company.id, accounts);
  console.log(`${accounts.length} conta(s) importada(s) para "${company.name}".`);
  for (const e of errors) console.warn(`Ignorada: ${e}`);
  console.log("Depois de conferir no painel, apague o accounts.json antigo (ele tem tokens em texto puro).");
}

main().finally(() => db.$disconnect());
