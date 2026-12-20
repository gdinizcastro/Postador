package site.postador.app;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import com.getcapacitor.Plugin;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.regex.Pattern;

/**
 * Mesmas regras do app do Windows (desktop/main.js):
 * - painel, login e cadastro do Postador.site abrem dentro do app;
 * - a home ("/" e "/en") leva para o login;
 * - as outras páginas públicas do site (preços, blog, termos...) abrem no navegador.
 * Endereços de fora do site seguem a lista allowNavigation do capacitor.config.json.
 */
@CapacitorPlugin(name = "Rotas")
public class RotasPlugin extends Plugin {

    private static final String SITE = "https://postador.site";

    private static final Pattern APP_PATHS = Pattern.compile(
        "^/(app|admin|api|entrar|cadastrar|esqueci-senha|redefinir-senha|convite|autorizar|aprovar|media)(/.*)?$"
    );

    @Override
    public Boolean shouldOverrideLoad(Uri url) {
        String host = url.getHost();
        boolean site = "https".equals(url.getScheme()) && ("postador.site".equals(host) || "www.postador.site".equals(host));
        if (!site) return null; // decisão padrão do Capacitor

        String path = url.getPath() == null ? "/" : url.getPath();
        if (path.isEmpty() || "/".equals(path) || "/en".equals(path) || "/en/".equals(path)) {
            getBridge().getWebView().post(() -> getBridge().getWebView().loadUrl(SITE + "/entrar"));
            return true;
        }
        if (APP_PATHS.matcher(path).matches()) return false; // abre no app

        try {
            getActivity().startActivity(new Intent(Intent.ACTION_VIEW, url));
        } catch (ActivityNotFoundException ignored) {}
        return true;
    }
}
