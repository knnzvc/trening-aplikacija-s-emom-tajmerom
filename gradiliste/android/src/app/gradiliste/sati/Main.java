package app.gradiliste.sati;

import android.app.Activity;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.util.AtomicFile;
import android.util.Base64;
import android.webkit.*;
import java.io.*;
import org.json.JSONObject;

/** Prikazuje stranicu iz paketa (assets) i čuva podatke u fajl. Aplikacija nema pristup internetu. */
public class Main extends Activity {
    static final String HOST = "appassets.androidplatform.net", BASE = "https://" + HOST + "/";
    static final int SAVE = 1, PICK = 2;
    private WebView web;
    private byte[] pending;
    private String pendingMime;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setAllowFileAccess(false);
        web.addJavascriptInterface(new Bridge(), "Native");
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                String p = r.getUrl().getPath();
                if (HOST.equals(r.getUrl().getHost()) && p != null) {
                    String f = p.length() < 2 ? "index.html" : p.substring(1);
                    try { return new WebResourceResponse(mime(f), "utf-8", getAssets().open(f)); }
                    catch (IOException e) { /* nema takvog fajla */ }
                }
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0]));
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return !HOST.equals(r.getUrl().getHost());
            }
        });
        setContentView(web);
        web.loadUrl(BASE);
    }

    static String mime(String f) {
        return f.endsWith(".html") ? "text/html" : f.endsWith(".js") ? "text/javascript" : f.endsWith(".css") ? "text/css"
            : f.endsWith(".woff2") ? "font/woff2" : "application/octet-stream";
    }

    static byte[] readAll(InputStream in) throws IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        byte[] b = new byte[8192];
        for (int n; (n = in.read(b)) > 0; ) o.write(b, 0, n);
        return o.toByteArray();
    }

    /** Pozivi iz app.js; stižu na pozadinskoj niti. */
    class Bridge {
        private final AtomicFile file = new AtomicFile(new File(getFilesDir(), "podaci.json"));

        @JavascriptInterface public synchronized String load() throws IOException {
            try { return new String(file.readFully(), "UTF-8"); } catch (FileNotFoundException e) { return ""; }
        }

        @JavascriptInterface public synchronized boolean save(String t) {
            FileOutputStream o = null;
            try { o = file.startWrite(); o.write(t.getBytes("UTF-8")); file.finishWrite(o); return true; }
            catch (IOException e) { if (o != null) file.failWrite(o); return false; }
        }

        @JavascriptInterface public void saveFile(String name, String type, String b64) {
            byte[] data = Base64.decode(b64, Base64.DEFAULT);
            if (Build.VERSION.SDK_INT >= 29) { toDownloads(name, type, data); return; }
            pending = data; pendingMime = type;
            start(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type).putExtra(Intent.EXTRA_TITLE, name), SAVE);
        }

        @JavascriptInterface public void pick() {
            start(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), PICK);
        }

        @JavascriptInterface public void share(String uri, String type) {
            Uri u = Uri.parse(uri);
            Intent i = new Intent(Intent.ACTION_SEND).setType(type).putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            i.setClipData(ClipData.newRawUri("", u));
            startActivity(Intent.createChooser(i, null));
        }

        @JavascriptInterface public boolean open(String uri, String type) {
            try {
                startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(Uri.parse(uri), type).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
                return true;
            } catch (RuntimeException e) { return false; }
        }
    }

    private void toDownloads(String name, String type, byte[] data) {
        Uri u = null;
        try {
            ContentValues v = new ContentValues();
            v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
            v.put(MediaStore.MediaColumns.MIME_TYPE, type);
            u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
            write(u, data);
            saved(true, name, u.toString(), type);
        } catch (IOException | RuntimeException e) {
            if (u != null) try { getContentResolver().delete(u, null, null); } catch (RuntimeException x) { /* nema šta da se briše */ }
            saved(false, name, "", type);
        }
    }

    private void write(Uri u, byte[] data) throws IOException {
        try (OutputStream o = getContentResolver().openOutputStream(u)) {
            if (o == null) throw new IOException("nema fajla");
            o.write(data);
        }
    }

    private void start(final Intent i, final int code) {
        runOnUiThread(new Runnable() { @Override public void run() {
            try { startActivityForResult(i, code); } catch (RuntimeException e) { saved(false, "fajl", "", ""); }
        } });
    }

    private void js(final String code) {
        runOnUiThread(new Runnable() { @Override public void run() { web.evaluateJavascript(code, null); } });
    }

    private void saved(boolean ok, String name, String uri, String type) {
        js("sacuvano(" + ok + "," + JSONObject.quote(name) + "," + JSONObject.quote(uri) + "," + JSONObject.quote(type) + ")");
    }

    @Override protected void onActivityResult(int code, int result, Intent d) {
        Uri u = result == RESULT_OK && d != null ? d.getData() : null;
        if (code == SAVE) {
            byte[] data = pending; pending = null;
            if (u == null) { saved(false, "", "", ""); return; }
            try { if (data == null) throw new IOException("prekinuto"); write(u, data); saved(true, "Radni sati", u.toString(), pendingMime); }
            catch (IOException | RuntimeException e) { saved(false, "fajl", "", ""); }
        } else if (code == PICK && u != null) {
            String t = "";
            try (InputStream in = getContentResolver().openInputStream(u)) { t = new String(readAll(in), "UTF-8"); }
            catch (IOException | RuntimeException e) { /* prazan tekst: app.js javlja grešku */ }
            js("ucitano(" + JSONObject.quote(t) + ")");
        }
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("self.nazad?nazad():false", new ValueCallback<String>() {
            @Override public void onReceiveValue(String handled) { if (!"true".equals(handled)) moveTaskToBack(true); }
        });
    }

    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }
}
