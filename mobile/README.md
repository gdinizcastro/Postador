# Postador para celular (Android e iPhone)

App feito com [Capacitor](https://capacitorjs.com): abre o painel do Postador.site
(`https://postador.site/app`) numa tela própria, igual ao app do Windows (`desktop/`).
Sem sessão, o site leva para `/entrar`.

- Painel, login, cadastro e conexão das redes abrem dentro do app.
- A home leva para o login; as outras páginas públicas (preços, blog, termos) abrem no navegador.
- Botão "voltar" do Android volta a página; na primeira página, fecha o app.
- Sem internet, mostra a tela `www/offline.html`.

Como o conteúdo vem do site, **mudanças no Postador.site aparecem no app sem publicar nova versão**.
Só é preciso gerar o app de novo quando mudar ícone, nome ou estas regras.

## Android

O GitHub Actions (`.github/workflows/mobile.yml`) gera o `.apk`:
- em PR: artefato `Postador-Android` na execução;
- na `main`: Release `android-v<versão>` (aumente `version` em `package.json` para gerar outra).

O `.apk` de teste instala direto no celular (permitir "instalar apps desconhecidos").
Para a Play Store é preciso gerar o `.aab` assinado (`./gradlew bundleRelease`) com a chave de upload.

Rodar local (precisa Node 24+, JDK 21 e Android SDK):

```bash
npm ci
npx cap sync android
cd android && ./gradlew assembleDebug
```

## O que o app faz além de mostrar o site

- Login com Google e conexão das redes abrem no navegador do celular (o Google e a Meta bloqueiam login
  dentro de apps) e voltam para o app já logado. Lado do site: `src/lib/native-app.ts` e `src/app/api/app/`.
- Sem compras dentro do app (regras da Play Store e da App Store): o app se identifica no User-Agent
  (`PostadorApp/`), o site troca as páginas de plano/checkout por `/app/plano-no-app` e o app esconde os links de compra.
- Android: compartilhar foto/vídeo da galeria para o Postador; "Baixar" salva em Downloads.
- iPhone: só login com e-mail e senha (sem cadastro e sem Google; o Google exigiria também "Entrar com a Apple").

## Assinatura do Android (Play Store)

A chave de upload fica nos arquivos do projeto (`app-android/chave-de-upload`), fora do git.
Sem os secrets dela no GitHub, o CI gera o `.aab` sem assinatura; para assinar:

```bash
jarsigner -sigalg SHA256withRSA -digestalg SHA-256 -keystore postador-upload.jks Postador-Android-X.aab postador-upload
```

## iPhone

O projeto está em `ios/`. Gerar e publicar exige um Mac com Xcode e conta Apple Developer:

```bash
npm ci
npx cap sync ios
npx cap open ios   # no Xcode: escolher o time, Archive, enviar à App Store Connect
```

## Ícones e tela de abertura

Ficam em `assets/` e são gerados com `npx capacitor-assets generate --android --ios`.
