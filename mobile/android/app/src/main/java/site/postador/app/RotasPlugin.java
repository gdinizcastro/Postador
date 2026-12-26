package site.postador.app;

import android.net.Uri;
import com.getcapacitor.Plugin;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.regex.Pattern;

/**
 * Para onde vai cada endereço aberto dentro do app (mesma ideia do app do Windows, desktop/main.js):
 * - painel, login e cadastro do Postador.site: dentro do app;
 * - a home ("/" e "/en"): login;
 * - "Entrar com Google" e conexão das redes: navegador do celular (ver AppLinks);
 * - páginas de preço e compra: tela "Seu plano" (pela regra de pagamentos da Play Store o app não vende);
 * - outras páginas públicas (termos, privacidade, documentação): navegador.
 * Endereços de fora do site seguem a lista allowNavigation do capacitor.config.json.
 */
@CapacitorPlugin(name = "Rotas")
public class RotasPlugin extends Plugin {

    private static final Pattern APP_PATHS = Pattern.compile(
        "^/(app|admin|api|entrar|cadastrar|esqueci-senha|redefinir-senha|convite|autorizar|aprovar|media)(/.*)?$"
    );
    // Início da conexão de uma rede (/api/connect/meta, /api/connect/tiktok...) e do Canva.
    private static final Pattern CONNECT = Pattern.compile("^/api/(connect/[\\w-]+|canva/conectar)/?$");
    private static final Pattern PURCHASE = Pattern.compile("^/(en/)?(precos|pricing|pro-ia|oferta)(/.*)?$");

    @Override
    public Boolean shouldOverrideLoad(Uri url) {
        String scheme = url.getScheme();
        if (!"https".equals(scheme) && !"http".equals(scheme)) return null;

        if ("accounts.google.com".equals(url.getHost())) {
            AppLinks.startGoogleLogin(getActivity());
            return true;
        }
        if (!AppLinks.isSite(url)) return null; // decisão padrão do Capacitor

        String path = url.getPath() == null ? "/" : url.getPath();
        if (path.isEmpty() || "/".equals(path) || "/en".equals(path) || "/en/".equals(path)) return load("/entrar");
        if ("/api/app/abrir".equals(path)) {
            AppLinks.openInBrowserTab(getActivity(), url);
            return true;
        }
        if (CONNECT.matcher(path).matches()) {
            String next = url.getEncodedQuery() == null ? path : path + "?" + url.getEncodedQuery();
            return load("/api/app/navegador?next=" + Uri.encode(next));
        }
        if (PURCHASE.matcher(path).matches()) return load("/app/plano-no-app");
        if (APP_PATHS.matcher(path).matches()) return false; // abre no app

        AppLinks.openExternal(getContext(), url);
        return true;
    }

    private Boolean load(String path) {
        getBridge().getWebView().post(() -> getBridge().getWebView().loadUrl(AppLinks.SITE + path));
        return true;
    }
}
