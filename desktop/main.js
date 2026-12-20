// Postador para Windows: uma janela que abre direto no login do Postador.site
// e, depois de entrar, mostra o painel (/app). O site público (home, preços etc.)
// não aparece dentro do app: esses links abrem no navegador.
const { app, BrowserWindow, shell, Menu, session } = require("electron");
const path = require("path");

const SITE = "https://postador.site";
const START = `${SITE}/app`; // sem sessão, o site redireciona para /entrar

// Páginas do Postador.site que abrem dentro do app.
const APP_PATHS = [
  /^\/app(\/|$)/,
  /^\/admin(\/|$)/,
  /^\/api\//,
  /^\/(entrar|cadastrar|esqueci-senha|redefinir-senha|convite|autorizar|aprovar)(\/|$)/,
];

function isSite(u) {
  return u.protocol === "https:" && (u.hostname === "postador.site" || u.hostname === "www.postador.site");
}

// Decide o que fazer com um endereço: abrir no app, mandar para o login ou abrir no navegador.
function route(raw) {
  let u;
  try { u = new URL(raw); } catch { return "block"; }
  if (isSite(u)) {
    if (u.pathname === "/" || u.pathname === "/en" || u.pathname === "/en/") return "login";
    return APP_PATHS.some((re) => re.test(u.pathname)) ? "app" : "external";
  }
  // Fora do site (login do Google, conexão das redes, Mercado Pago): segue dentro do app
  // para a volta cair na mesma sessão.
  if (u.protocol === "https:") return "app";
  if (u.protocol === "mailto:" || u.protocol === "tel:") return "external";
  return "block";
}

function openExternal(url) {
  try {
    const p = new URL(url).protocol;
    if (["https:", "http:", "mailto:", "tel:"].includes(p)) shell.openExternal(url);
  } catch {}
}

let win;

function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 380,
    minHeight: 560,
    title: "Postador",
    icon: path.join(__dirname, "build", "icon.png"),
    backgroundColor: "#ffffff",
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: true,
    },
  });

  win.once("ready-to-show", () => win.show());

  const guard = (event, url) => {
    const r = route(url);
    if (r === "app") return;
    event.preventDefault();
    if (r === "login") win.loadURL(`${SITE}/entrar`);
    else if (r === "external") openExternal(url);
  };
  win.webContents.on("will-navigate", guard);
  win.webContents.on("will-redirect", guard);

  // Navegação interna do site (ex.: "Sair" leva para a home sem recarregar a página).
  win.webContents.on("did-navigate-in-page", (_e, url, isMainFrame) => {
    if (!isMainFrame) return;
    const r = route(url);
    if (r === "login") win.loadURL(`${SITE}/entrar`);
    else if (r === "external") {
      openExternal(url);
      if (win.webContents.navigationHistory.canGoBack()) win.webContents.navigationHistory.goBack();
      else win.loadURL(START);
    }
  });

  // Links com target=_blank (ver post na rede, termos, suporte...) abrem no navegador.
  win.webContents.setWindowOpenHandler(({ url }) => {
    openExternal(url);
    return { action: "deny" };
  });

  // Sem internet: mostra um aviso simples com botão para tentar de novo.
  win.webContents.on("did-fail-load", (_e, code, _desc, url, isMainFrame) => {
    if (!isMainFrame || code === -3) return; // -3 = navegação cancelada
    const html = `<!doctype html><meta charset="utf-8"><title>Postador</title>
      <body style="font-family:system-ui,Segoe UI,sans-serif;display:grid;place-items:center;height:100vh;margin:0;color:#222">
      <div style="text-align:center;max-width:360px">
      <h2>Sem conexão com o Postador</h2>
      <p>Verifique sua internet e tente de novo.</p>
      <button onclick="location.href='${START}'" style="padding:10px 22px;border-radius:10px;border:0;background:#111;color:#fff;font-size:15px;cursor:pointer">Tentar de novo</button>
      </div></body>`;
    win.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(html));
  });

  win.loadURL(START);
}

// Só uma janela do app aberta por vez.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
  });

  app.whenReady().then(() => {
    // User agent de Chrome comum (sem "Electron"), para o login com Google funcionar.
    const ua = session.defaultSession.getUserAgent().replace(/\s?Electron\/\S+/, "").replace(/\s?postador-desktop\/\S+/i, "").replace(/\s?Postador\/\S+/, "");
    session.defaultSession.setUserAgent(ua);
    app.userAgentFallback = ua;

    // Menu mínimo (Alt mostra): recarregar, zoom, sair.
    Menu.setApplicationMenu(Menu.buildFromTemplate([
      { label: "Postador", submenu: [
        { label: "Ir para o painel", accelerator: "CmdOrCtrl+Shift+H", click: () => win && win.loadURL(START) },
        { role: "reload", label: "Recarregar" },
        { type: "separator" },
        { role: "quit", label: "Sair" },
      ] },
      { label: "Editar", submenu: [
        { role: "undo", label: "Desfazer" }, { role: "redo", label: "Refazer" }, { type: "separator" },
        { role: "cut", label: "Recortar" }, { role: "copy", label: "Copiar" }, { role: "paste", label: "Colar" },
        { role: "selectAll", label: "Selecionar tudo" },
      ] },
      { label: "Exibir", submenu: [
        { role: "resetZoom", label: "Tamanho normal" }, { role: "zoomIn", label: "Aumentar" },
        { role: "zoomOut", label: "Diminuir" }, { type: "separator" },
        { role: "togglefullscreen", label: "Tela cheia" },
      ] },
    ]));

    createWindow();
  });

  app.on("window-all-closed", () => app.quit());
}
