package app.gradiliste.betonara;

import android.app.Activity;
import android.content.*;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.util.AtomicFile;
import android.webkit.*;
import java.io.*;
import java.util.*;
import app.gradiliste.veza.Veza;
import org.json.JSONObject;

/** Prikazuje stranicu iz paketa (assets) i čuva podatke u fajl. Internet koristi samo Slanje.java, za bazu iz pozivnice; stranica mu nema pristup. */
public class Main extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    private WebView web;
    private boolean ready;
    private final List<String> queue = new ArrayList<>();

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        if ((getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES) web.setBackgroundColor(0xff0e1a27);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setBlockNetworkLoads(true);
        web.addJavascriptInterface(new Bridge(), "Native");
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                String p = r.getUrl().getPath();
                if (HOST.equals(r.getUrl().getHost()) && p != null) {
                    String f = p.length() < 2 ? "index.html" : p.substring(1);
                    try { return new WebResourceResponse(mime(f), "utf-8", getAssets().open(f)); } catch (IOException e) { /* nema takvog fajla */ }
                }
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0]));
            }
            @Override public void onPageFinished(WebView v, String url) {
                ready = true;
                for (String code : queue) web.evaluateJavascript(code, null);
                queue.clear();
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !HOST.equals(r.getUrl().getHost()); }
        });
        setContentView(web);
        Slanje.stranica = this;
        web.loadUrl("https://" + HOST + "/");
        Stiglo.zakazi(this);
        if (state == null && Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED)
            requestPermissions(new String[] { "android.permission.POST_NOTIFICATIONS" }, 5);
    }

    static String mime(String f) {
        return f.endsWith(".html") ? "text/html" : f.endsWith(".js") ? "text/javascript" : f.endsWith(".css") ? "text/css" : f.endsWith(".woff2") ? "font/woff2" : "application/octet-stream";
    }

    @Override protected void onResume() { super.onResume(); js("self.osvjezi&&osvjezi()"); }

    /** Pozivi iz app.js; stižu na pozadinskoj niti. */
    class Bridge {
        private final AtomicFile file = new AtomicFile(new File(getFilesDir(), "podaci.json"));

        @JavascriptInterface public synchronized String load() throws IOException {
            try { return new String(file.readFully(), "UTF-8"); } catch (FileNotFoundException e) { return ""; }
        }

        @JavascriptInterface public synchronized boolean save(String t) {
            FileOutputStream o = null;
            try { o = file.startWrite(); o.write(t.getBytes("UTF-8")); file.finishWrite(o); }
            catch (IOException e) { if (o != null) file.failWrite(o); return false; }
            return true;
        }

        /** Po ovome app.js vidi da su podaci preneseni na drugi telefon. Ostaje na telefonu, ne šalje se nikuda. */
        @JavascriptInterface public String telefon() { return Settings.Secure.getString(getContentResolver(), Settings.Secure.ANDROID_ID); }

        /** Adresa baze i tajna iz pozivnice; prazno prekida vezu. */
        @JavascriptInterface public void vezaPostavi(String url, String tajna) { Slanje.postavi(Main.this, url, tajna); Stiglo.zakazi(Main.this); }
        /** Vrijeme zadnjeg slanja koje je baza primila, i ono dok je aplikacija bila zatvorena. */
        @JavascriptInterface public String vezaPrimljeno() { return String.valueOf(Slanje.pref(Main.this).getLong("primljeno", 0)); }
        /** Ishod stiže u vezaPoslano() u app.js. */
        @JavascriptInterface public void vezaSalji(String uredjaj, final String vrijeme, String tekst) {
            final boolean ok = Slanje.stavi(Main.this, uredjaj, Long.parseLong(vrijeme), tekst);
            Slanje.RED.execute(new Runnable() { @Override public void run() { if (ok) Slanje.posalji(Main.this); else js("vezaPoslano(-1," + vrijeme + ")"); } });
        }
        /** Narudžbe i vrijeme zadnjeg slanja s ovog telefona iz baze; ishod stiže u vezaSpisak() u app.js, uz tajnu veze na koju se odnosi. */
        @JavascriptInterface public void vezaSpisak(final String uredjaj) {
            Slanje.RED.execute(new Runnable() { @Override public void run() {
                String tajna = Slanje.pref(Main.this).getString("tajna", "");
                Veza v = Slanje.veza(Main.this);
                if (v == null) return;
                Veza.Odgovor s = v.spisak(), t = s.ok() ? v.vrijeme(uredjaj) : s;
                if (t.ok()) Stiglo.obradi(Main.this, s.tekst);
                js("vezaSpisak(" + (t.ok() ? 200 : t.kod) + "," + JSONObject.quote(s.tekst) + "," + JSONObject.quote(t.tekst) + "," + JSONObject.quote(tajna) + ")");
            } });
        }
        /** Otvorena narudžba: obavještenje se sklanja i više ne ponavlja. */
        @JavascriptInterface public void pregledano(String id, int izmjena) { Stiglo.pregledano(Main.this, id, izmjena); }
        /** Tekst kopiran u Viberu; stiže u zalijepljeno() u app.js. */
        @JavascriptInterface public void zalijepi() {
            runOnUiThread(new Runnable() { @Override public void run() {
                CharSequence t = "";
                try { ClipData d = getSystemService(ClipboardManager.class).getPrimaryClip(); if (d != null && d.getItemCount() > 0) t = d.getItemAt(0).coerceToText(Main.this); } catch (RuntimeException e) { /* prazan tekst: app.js javlja grešku */ }
                js("zalijepljeno(" + JSONObject.quote(String.valueOf(t)) + ")");
            } });
        }
    }

    void js(final String code) {
        runOnUiThread(new Runnable() { @Override public void run() { if (web == null) return; if (ready) web.evaluateJavascript(code, null); else queue.add(code); } });
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("self.nazad?nazad():false", new ValueCallback<String>() {
            @Override public void onReceiveValue(String handled) { if (!"true".equals(handled)) moveTaskToBack(true); }
        });
    }

    @Override protected void onDestroy() { if (Slanje.stranica == this) Slanje.stranica = null; web.destroy(); web = null; super.onDestroy(); }
}
