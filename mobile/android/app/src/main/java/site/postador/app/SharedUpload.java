package site.postador.app;

import android.content.Context;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;
import android.webkit.CookieManager;
import android.webkit.WebSettings;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import org.json.JSONObject;

/**
 * Envia a foto/vídeo compartilhado para o Postador (POST /api/media, mesmo envio do formulário
 * de nova publicação), com a sessão do app (cookies do WebView).
 */
final class SharedUpload {

    static final class Result {
        String mediaId;
        String error;
        boolean needsLogin;
    }

    interface Callback { void done(Result r); }

    private SharedUpload() {}

    static void start(Context ctx, Uri media, String fallbackType, Callback cb) {
        Context app = ctx.getApplicationContext();
        new Thread(() -> cb.done(run(app, media, fallbackType)), "postador-upload").start();
    }

    private static Result run(Context ctx, Uri media, String fallbackType) {
        Result r = new Result();
        String mime = ctx.getContentResolver().getType(media);
        if (mime == null) mime = fallbackType;
        if (mime == null || !(mime.startsWith("image/") || mime.startsWith("video/"))) {
            r.error = "Compartilhe uma foto ou um vídeo.";
            return r;
        }
        String url = AppLinks.SITE + "/api/media";
        String cookie = CookieManager.getInstance().getCookie(url);
        if (cookie == null || cookie.isEmpty()) {
            r.error = "Entre na sua conta e compartilhe de novo.";
            r.needsLogin = true;
            return r;
        }
        HttpURLConnection c = null;
        try (InputStream in = ctx.getContentResolver().openInputStream(media)) {
            if (in == null) throw new IllegalStateException("sem arquivo");
            c = (HttpURLConnection) new URL(url).openConnection();
            c.setRequestMethod("POST");
            c.setDoOutput(true);
            c.setConnectTimeout(20_000);
            c.setReadTimeout(300_000);
            c.setRequestProperty("Content-Type", mime);
            c.setRequestProperty("Cookie", cookie);
            c.setRequestProperty("User-Agent", WebSettings.getDefaultUserAgent(ctx) + " PostadorApp/1.1");
            long size = sizeOf(ctx, media);
            if (size > 0) c.setFixedLengthStreamingMode(size);
            else c.setChunkedStreamingMode(256 * 1024);
            try (OutputStream out = c.getOutputStream()) {
                byte[] buf = new byte[256 * 1024];
                int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            }
            int code = c.getResponseCode();
            InputStream body = code < 400 ? c.getInputStream() : c.getErrorStream();
            JSONObject json = new JSONObject(read(body));
            if (code < 400 && json.has("id")) {
                r.mediaId = json.getString("id");
            } else {
                r.error = json.optString("error", "Não foi possível enviar o arquivo.");
                r.needsLogin = code == 401;
            }
        } catch (Exception e) {
            r.error = "Não foi possível enviar o arquivo. Confira a internet e tente de novo.";
        } finally {
            if (c != null) c.disconnect();
        }
        return r;
    }

    private static long sizeOf(Context ctx, Uri uri) {
        try (Cursor cur = ctx.getContentResolver().query(uri, new String[] { OpenableColumns.SIZE }, null, null, null)) {
            if (cur != null && cur.moveToFirst() && !cur.isNull(0)) return cur.getLong(0);
        } catch (Exception ignored) {}
        return -1;
    }

    private static String read(InputStream in) throws java.io.IOException {
        if (in == null) return "{}";
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = in.read(buf)) > 0) b.write(buf, 0, n);
        return b.toString("UTF-8");
    }
}
