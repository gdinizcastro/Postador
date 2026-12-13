// Mensagem de sucesso/erro vinda da URL (?ok= / ?erro=) depois de uma ação.
export function Flash({ ok, erro }: { ok?: string | string[]; erro?: string | string[] }) {
  const one = (v?: string | string[]) => (Array.isArray(v) ? v[0] : v);
  return (
    <>
      {one(ok) && <p role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{one(ok)}</p>}
      {one(erro) && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{one(erro)}</p>}
    </>
  );
}
