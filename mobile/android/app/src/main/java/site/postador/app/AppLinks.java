package site.postador.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import androidx.browser.customtabs.CustomTabsIntent;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;

/**
 * Caminhos entre o app e o navegador do celular (Chrome Custom Tab).
 * O Google e as redes (Meta, TikTok...) não deixam entrar dentro de apps (WebView), então:
 * - "Entrar com Google" abre no navegador e volta por postador://entrar?token=...;
 * - conectar uma rede abre no navegador já logado e volta por postador://abrir?path=...
 * O lado do site está em src/lib/native-app.ts.
 */
final class AppLinks {

    static final String SITE = "https://postador.site";
    private static final String PREFS = "postador";
    private static final String GOOGLE_VERIFIER = "google_verifier";

    private AppLinks() {}

    static boolean isSite(Uri u) {
        String host = u.getHost();
        return "https".equals(u.getScheme()) && ("postador.site".equals(host) || "www.postador.site".equals(host));
    }

    /** Abre um endereço no Chrome Custom Tab (ou no navegador padrão, se não houver). */
    static void openInBrowserTab(Activity activity, Uri url) {
        try {
            new CustomTabsIntent.Builder().setShowTitle(true).build().launchUrl(activity, url);
        } catch (ActivityNotFoundException e) {
            openExternal(activity, url);
        }
    }

    static void openExternal(Context ctx, Uri url) {
        try {
            Intent i = new Intent(Intent.ACTION_VIEW, url);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(i);
        } catch (ActivityNotFoundException ignored) {}
    }

    /** "Entrar com Google": guarda um segredo e manda só o hash dele para o site (como no PKCE). */
    static void startGoogleLogin(Activity activity) {
        byte[] raw = new byte[32];
        new SecureRandom().nextBytes(raw);
        String verifier = b64(raw);
        activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(GOOGLE_VERIFIER, verifier).apply();
        openInBrowserTab(activity, Uri.parse(SITE + "/entrar/google-app?c=" + b64(sha256(verifier))));
    }

    /** Segredo do último "Entrar com Google" (vale uma vez). */
    static String takeGoogleVerifier(Context ctx) {
        android.content.SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String v = p.getString(GOOGLE_VERIFIER, null);
        p.edit().remove(GOOGLE_VERIFIER).apply();
        return v;
    }

    /** Volta do navegador: só páginas do painel ou do login (o resto vai para o painel). */
    static String safePath(String path) {
        if (path == null || !path.startsWith("/") || path.startsWith("//") || path.contains("\\")) return "/app";
        if (!path.matches("^/(app|entrar)([/?].*)?$")) return "/app";
        return path;
    }

    private static String b64(byte[] b) {
        return Base64.encodeToString(b, Base64.URL_SAFE | Base64.NO_PADDING | Base64.NO_WRAP);
    }

    private static byte[] sha256(String s) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.US_ASCII));
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }
}
