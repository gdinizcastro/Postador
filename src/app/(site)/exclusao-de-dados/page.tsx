export const metadata = { title: "Exclusão de dados" };

// Instruções públicas de exclusão de dados (também servem como página para as lojas e a Meta).
export default function DataDeletionInfoPage() {
  return (
    <div className="mx-auto max-w-2xl px-6 py-16">
      <h1 className="text-3xl font-semibold">Como excluir seus dados</h1>
      <div className="mt-6 flex flex-col gap-4 text-black/80">
        <p>Você pode apagar os dados das suas redes no Postador.site de três jeitos:</p>
        <ol className="flex list-decimal flex-col gap-2 pl-5">
          <li>No painel, em <strong>Contas</strong>, clique em <strong>Desconectar</strong> na conta. O acesso e os tokens dela são apagados na hora.</li>
          <li>No Facebook, vá em <strong>Configurações › Apps e sites</strong>, remova o Postador.site e peça a exclusão dos dados. Nós apagamos as Páginas e contas do Instagram conectadas por você e mostramos um código para acompanhar.</li>
          <li>Para apagar sua conta inteira do Postador.site, escreva para o suporte pelo e-mail informado no site.</li>
        </ol>
      </div>
    </div>
  );
}
