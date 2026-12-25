package site.postador.app;

import android.app.AlertDialog;
import android.app.DownloadManager;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.webkit.CookieManager;
import android.webkit.URLUtil;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Set;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {

    private static final Set<String> SITE_ORIGINS = Collections.unmodifiableSet(
        new java.util.HashSet<>(java.util.Arrays.asList("https://postador.site", "https://www.postador.site"))
    );

    // Roda em toda página do site, antes do resto:
    // - esconde o que é de compra (plano, checkout, preços), pela regra de pagamentos da Play Store;
    // - "Baixar" (links com download) vai para os Downloads do celular.
    private static final String PAGE_SCRIPT =
        "(function(){if(window.__postadorApp)return;window.__postadorApp=1;" +
        "var css='[data-compra],[data-app-oculto],a[href^=\"/app/plano\"],a[href^=\"/app/checkout\"],a[href^=\"/app/oferta\"],a[href^=\"/precos\"],a[href^=\"/pro-ia\"],a[href*=\"postador.site/precos\"]{display:none!important}';" +
        "try{var sh=new CSSStyleSheet();sh.replaceSync(css);document.adoptedStyleSheets=document.adoptedStyleSheets.concat([sh]);}" +
        "catch(e){document.addEventListener('DOMContentLoaded',function(){var s=document.createElement('style');s.textContent=css;document.head.appendChild(s);});}" +
        "document.addEventListener('click',function(e){var a=e.target&&e.target.closest&&e.target.closest('a[download]');" +
        "if(!a||!window.PostadorApp||!/^https:/.test(a.href))return;e.preventDefault();e.stopPropagation();" +
        "PostadorApp.postMessage(JSON.stringify({baixar:a.href,nome:a.getAttribute('download')||''}));},true);})();";

    private boolean scriptAtDocumentStart = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(RotasPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        setupWebView();
        setupBackButton();
        handleIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        handleIntent(intent);
    }

    private WebView webView() {
        return getBridge() != null ? getBridge().getWebView() : null;
    }

    private void load(String path) {
        WebView wv = webView();
        if (wv != null) wv.post(() -> wv.loadUrl(AppLinks.SITE + path));
    }

    private void setupWebView() {
        WebView wv = webView();
        if (wv == null) return;

        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            WebViewCompat.addDocumentStartJavaScript(wv, PAGE_SCRIPT, SITE_ORIGINS);
            scriptAtDocumentStart = true;
        }
        // WebView antigo sem script no início da página: aplica quando a página termina de carregar.
        getBridge().addWebViewListener(new WebViewListener() {
            @Override
            public void onPageLoaded(WebView view) {
                if (!scriptAtDocumentStart && view.getUrl() != null && AppLinks.isSite(Uri.parse(view.getUrl()))) {
                    view.evaluateJavascript(PAGE_SCRIPT, null);
                }
            }
        });

        // Ponte só com as páginas do Postador.site (window.PostadorApp.postMessage).
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(wv, "PostadorApp", SITE_ORIGINS, (view, message, origin, isMainFrame, reply) -> {
                try {
                    JSONObject m = new JSONObject(message.getData());
                    String url = m.optString("baixar", "");
                    if (!url.isEmpty()) download(url, m.optString("nome", ""), null);
                } catch (Exception ignored) {}
            });
        }

        // Arquivos que o site manda baixar (Content-Disposition: attachment).
        wv.setDownloadListener((url, userAgent, contentDisposition, mimeType, length) ->
            download(url, URLUtil.guessFileName(url, contentDisposition, mimeType), mimeType));
    }

    private void download(String url, String name, String mime) {
        Uri u = Uri.parse(url);
        if (!"https".equals(u.getScheme())) return;
        if (name == null || name.isEmpty() || name.contains("/")) name = URLUtil.guessFileName(url, null, mime);
        try {
            DownloadManager.Request r = new DownloadManager.Request(u)
                .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                .setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name)
                .setTitle(name);
            if (AppLinks.isSite(u)) {
                String cookie = CookieManager.getInstance().getCookie(url);
                if (cookie != null) r.addRequestHeader("Cookie", cookie);
            }
            if (mime != null) r.setMimeType(mime);
            ((DownloadManager) getSystemService(DOWNLOAD_SERVICE)).enqueue(r);
            Toast.makeText(this, "Baixando para a pasta Downloads…", Toast.LENGTH_SHORT).show();
        } catch (Exception e) {
            Toast.makeText(this, "Não foi possível baixar o arquivo.", Toast.LENGTH_LONG).show();
        }
    }

    // Botão "voltar" do Android: volta a página anterior; na primeira página, fecha o app.
    private void setupBackButton() {
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView wv = webView();
                if (wv != null && wv.canGoBack()) {
                    wv.goBack();
                } else {
                    setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                    setEnabled(true);
                }
            }
        });
    }

    private void handleIntent(Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        Uri data = intent.getData();

        // Volta do navegador do celular (src/app/api/app/para-o-app e /voltar no site).
        if (Intent.ACTION_VIEW.equals(action) && data != null && "postador".equals(data.getScheme())) {
            if ("entrar".equals(data.getHost())) {
                String token = data.getQueryParameter("token");
                String verifier = AppLinks.takeGoogleVerifier(this);
                if (token != null && verifier != null) {
                    load("/api/app/entrar?token=" + Uri.encode(token) + "&v=" + Uri.encode(verifier));
                } else {
                    load("/entrar?erro=" + Uri.encode("Toque em “Continuar com Google” de novo."));
                }
            } else if ("abrir".equals(data.getHost())) {
                load(AppLinks.safePath(data.getQueryParameter("path")));
            }
            setIntent(new Intent());
            return;
        }

        // Foto ou vídeo compartilhado da galeria (ou de outro app) para o Postador.
        if (Intent.ACTION_SEND.equals(action) || Intent.ACTION_SEND_MULTIPLE.equals(action)) {
            Uri media = sharedUri(intent);
            setIntent(new Intent());
            if (media == null) return;
            if (Intent.ACTION_SEND_MULTIPLE.equals(action)) {
                Toast.makeText(this, "O Postador usa um arquivo por publicação: vai o primeiro.", Toast.LENGTH_LONG).show();
            }
            uploadShared(media, intent.getType());
        }
    }

    @SuppressWarnings("deprecation")
    private Uri sharedUri(Intent intent) {
        if (Intent.ACTION_SEND.equals(intent.getAction())) {
            return Build.VERSION.SDK_INT >= 33
                ? intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri.class)
                : (Uri) intent.getParcelableExtra(Intent.EXTRA_STREAM);
        }
        ArrayList<Uri> list = Build.VERSION.SDK_INT >= 33
            ? intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM, Uri.class)
            : intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
        return list == null || list.isEmpty() ? null : list.get(0);
    }

    private void uploadShared(Uri media, String fallbackType) {
        AlertDialog dialog = new AlertDialog.Builder(this)
            .setMessage("Enviando o arquivo para o Postador…")
            .setCancelable(false)
            .show();
        SharedUpload.start(this, media, fallbackType, result -> runOnUiThread(() -> {
            dialog.dismiss();
            if (result.mediaId != null) {
                load("/app/publicacoes/nova?origem=compartilhado&midia=" + Uri.encode(result.mediaId));
            } else {
                Toast.makeText(this, result.error, Toast.LENGTH_LONG).show();
                if (result.needsLogin) load("/entrar");
            }
        }));
    }
}
