// App do Postador para Windows (código em desktop/). O instalador fica no servidor de arquivos;
// o site sempre aponta para /download/windows, que redireciona para a versão atual.
// Ao lançar uma versão nova: subir o .exe (ver deploy/servidor-arquivos/README.md) e trocar a versão aqui.
export const WINDOWS_APP = {
  version: "1.0.0",
  sizeMB: 98,
  file: "https://arquivos.postador.site/download/Postador-Setup.exe",
  href: "/download/windows",
} as const;
