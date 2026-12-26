import SwiftUI
import WebKit
import AuthenticationServices
import Capacitor

// App do Postador para iPhone: o painel do Postador.site numa tela própria, só com login
// (e-mail e senha). Sem cadastro, sem "Entrar com Google" e sem compras dentro do app
// (regras da App Store). Mesma ideia do app de Android (android/.../RotasPlugin.java).
// Tudo neste arquivo para não precisar mexer no projeto do Xcode.

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        PostadorViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

let postadorSite = "https://postador.site"

class PostadorViewController: CAPBridgeViewController {
    // Roda em toda página do site antes do resto: esconde compra (planos, preços, checkout),
    // cadastro e "Continuar com Google".
    private static let pageScript = """
    (function(){if(window.__postadorApp)return;window.__postadorApp=1;
    var css='[data-compra],[data-app-oculto],[data-google],[data-cadastro],a[href^="/app/plano"],a[href^="/app/checkout"],a[href^="/app/oferta"],a[href^="/precos"],a[href^="/pro-ia"],a[href^="/cadastrar"]{display:none!important}';
    try{var sh=new CSSStyleSheet();sh.replaceSync(css);document.adoptedStyleSheets=document.adoptedStyleSheets.concat([sh]);}
    catch(e){document.addEventListener('DOMContentLoaded',function(){var s=document.createElement('style');s.textContent=css;document.head.appendChild(s);});}})();
    """

    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(RotasPlugin())
        let script = WKUserScript(source: Self.pageScript, injectionTime: .atDocumentStart, forMainFrameOnly: true)
        webView?.configuration.userContentController.addUserScript(script)
    }
}

@objc(RotasPlugin)
class RotasPlugin: CAPPlugin, CAPBridgedPlugin, ASWebAuthenticationPresentationContextProviding {
    let identifier = "RotasPlugin"
    let jsName = "Rotas"
    let pluginMethods: [CAPPluginMethod] = []

    private var authSession: ASWebAuthenticationSession?

    private static let appPaths = try! NSRegularExpression(
        pattern: "^/(app|admin|api|entrar|esqueci-senha|redefinir-senha|convite|autorizar|aprovar|media)(/.*)?$")
    private static let connect = try! NSRegularExpression(pattern: "^/api/(connect/[\\w-]+|canva/conectar)/?$")
    private static let purchase = try! NSRegularExpression(pattern: "^/(en/)?(precos|pricing|pro-ia|oferta)(/.*)?$")

    private static func matches(_ re: NSRegularExpression, _ s: String) -> Bool {
        re.firstMatch(in: s, range: NSRange(s.startIndex..., in: s)) != nil
    }

    static func isSite(_ url: URL) -> Bool {
        url.scheme == "https" && (url.host == "postador.site" || url.host == "www.postador.site")
    }

    override func shouldOverrideLoad(_ navigationAction: WKNavigationAction) -> NSNumber? {
        guard let url = navigationAction.request.url, url.scheme == "https" || url.scheme == "http" else { return nil }
        if navigationAction.targetFrame?.isMainFrame == false { return nil }

        // Sem "Entrar com Google" no app de iPhone: volta para o login.
        if url.host == "accounts.google.com" { return load("/entrar") }
        if !Self.isSite(url) { return nil } // decisão padrão do Capacitor

        let path = url.path.isEmpty ? "/" : url.path
        if path == "/" || path == "/en" || path.hasPrefix("/cadastrar") { return load("/entrar") }
        if path == "/api/app/abrir" {
            openAuthSession(url)
            return true
        }
        if Self.matches(Self.connect, path) {
            var next = path
            if let q = url.query { next += "?" + q }
            let enc = next.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? "/app"
            return load("/api/app/navegador?next=" + enc)
        }
        if Self.matches(Self.purchase, path) { return load("/app/plano-no-app") }
        if Self.matches(Self.appPaths, path) { return false }

        // Termos, privacidade, documentação: no Safari.
        DispatchQueue.main.async { UIApplication.shared.open(url) }
        return true
    }

    private func load(_ path: String) -> NSNumber {
        DispatchQueue.main.async { [weak self] in
            guard let url = URL(string: postadorSite + path) else { return }
            self?.bridge?.webView?.load(URLRequest(url: url))
        }
        return true
    }

    // Conexão das redes (Meta etc. não deixam entrar dentro de apps): abre numa janela do Safari
    // já logada; no fim o site manda para postador://abrir?path=... e a janela fecha sozinha.
    private func openAuthSession(_ url: URL) {
        DispatchQueue.main.async { [weak self] in
            guard let self else { return }
            let session = ASWebAuthenticationSession(url: url, callbackURLScheme: "postador") { [weak self] callback, _ in
                self?.authSession = nil
                guard let callback, callback.host == "abrir",
                      let items = URLComponents(url: callback, resolvingAgainstBaseURL: false)?.queryItems,
                      let path = items.first(where: { $0.name == "path" })?.value,
                      path.hasPrefix("/"), !path.hasPrefix("//") else {
                    _ = self?.load("/app/contas")
                    return
                }
                _ = self?.load(path)
            }
            session.presentationContextProvider = self
            session.prefersEphemeralWebBrowserSession = true
            self.authSession = session
            session.start()
        }
    }

    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        bridge?.viewController?.view.window ?? ASPresentationAnchor()
    }
}
