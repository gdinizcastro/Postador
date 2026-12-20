# Postador para Windows

App de Windows (Electron) que abre direto no login do Postador.site e, depois de entrar, mostra o painel (`/app`).

- Sem sessão: abre em `/entrar` (com link para `/cadastrar`).
- O site público (home, preços, termos, suporte) e links "ver na rede" abrem no navegador padrão.
- Login com Google, conexão das redes e Mercado Pago acontecem dentro da janela, para voltar logado.
- Ao sair da conta, volta para a tela de login.
- Tudo roda no servidor do Postador.site: qualquer deploy do site já aparece no app, sem reinstalar.

## Desenvolver

```bash
cd desktop
npm install
npm start          # abre o app
npm run dist       # gera dist/Postador-Setup-<versão>.exe (no Windows; no Linux precisa de Wine)
```

## Instalador

O workflow `.github/workflows/desktop.yml` gera o `.exe` no Windows do GitHub Actions.
Na `main`, publica numa Release `desktop-v<versão>`. Para lançar uma nova versão do instalador, suba o `version` em `desktop/package.json`.

O instalador não é assinado digitalmente: o Windows mostra o aviso do SmartScreen ("Mais informações" → "Executar assim mesmo"). Para tirar o aviso é preciso um certificado de assinatura de código.
