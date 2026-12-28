package app.gradiliste.gorivo;

import android.app.Activity;
import android.content.*;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.net.Uri;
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
    static final String HOST = "appassets.androidplatform.net", VIBER = "com.viber.voip";
    static final int PICK = 1, NAJVISE = 4 << 20;
    private WebView web;
    private boolean ready;
    private final List<String> queue = new ArrayList<>();

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        if ((getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES) web.setBackgroundColor(0xff15171a);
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
        Podsjetnik.zakazi(this);
        if (state == null && (getIntent().getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) == 0) primi(getIntent());
        if (state == null && Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED)
            requestPermissions(new String[] { "android.permission.POST_NOTIFICATIONS" }, 5);
    }

    static String mime(String f) {
        return f.endsWith(".html") ? "text/html" : f.endsWith(".js") ? "text/javascript" : f.endsWith(".css") ? "text/css" : f.endsWith(".woff2") ? "font/woff2" : "application/octet-stream";
    }

    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); primi(i); }
    @Override protected void onResume() { super.onResume(); js("self.osvjezi&&osvjezi()"); }

    /** Fajl dodirnut u Viberu (VIEW) ili podijeljen (SEND). */
    private void primi(Intent i) {
        Uri u = Intent.ACTION_VIEW.equals(i.getAction()) ? i.getData() : Intent.ACTION_SEND.equals(i.getAction()) ? (Uri) i.getParcelableExtra(Intent.EXTRA_STREAM) : null;
        if (u != null) procitaj(u);
    }

    private void procitaj(final Uri u) {
        new Thread(new Runnable() { @Override public void run() {
            String t = "";
            if ("content".equals(u.getScheme())) try (InputStream in = getContentResolver().openInputStream(u)) { t = tekst(in); } catch (IOException | RuntimeException e) { /* prazan tekst: app.js javlja grešku */ }
            js("stiglo(" + JSONObject.quote(t) + ")");
        } }).start();
    }

    static String tekst(InputStream in) throws IOException {
        if (in == null) throw new IOException("nema fajla");
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        byte[] b = new byte[16384];
        for (int n; (n = in.read(b)) > 0; ) { o.write(b, 0, n); if (o.size() > NAJVISE) throw new IOException("prevelik fajl"); }
        return o.toString("UTF-8");
    }

    /** Pozivi iz app.js; stižu na pozadinskoj niti. */
    class Bridge {
        private final AtomicFile file = new AtomicFile(new File(getFilesDir(), "podaci.json"));

        @JavascriptInterface public synchronized String load() throws IOException {
            try { return new String(file.readFully(), "UTF-8"); } catch (FileNotFoundException e) { return ""; }
        }

        /** neposlano = koliko upisa još nije poslano, po tome ide popodnevni podsjetnik; negativan broj: poslani su na Viber, a nije potvrđeno. */
        @JavascriptInterface public synchronized boolean save(String t, int neposlano) {
            FileOutputStream o = null;
            try { o = file.startWrite(); o.write(t.getBytes("UTF-8")); file.finishWrite(o); }
            catch (IOException e) { if (o != null) file.failWrite(o); return false; }
            Podsjetnik.stanje(Main.this, neposlano);
            return true;
        }

        @JavascriptInterface public void pick() {
            runOnUiThread(new Runnable() { @Override public void run() {
                try { startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), PICK); } catch (RuntimeException e) { js("stiglo('')"); }
            } });
        }

        /** Po ovome app.js vidi da su podaci preneseni na drugi telefon. Ostaje na telefonu, ne šalje se nikuda. */
        @JavascriptInterface public String telefon() { return Settings.Secure.getString(getContentResolver(), Settings.Secure.ANDROID_ID); }

        /** Adresa baze i tajna iz pozivnice; prazno prekida vezu. */
        @JavascriptInterface public void vezaPostavi(String url, String tajna) { Slanje.postavi(Main.this, url, tajna); }
        /** Vrijeme zadnjeg slanja koje je baza primila, i ono dok je aplikacija bila zatvorena. */
        @JavascriptInterface public String vezaPrimljeno() { return String.valueOf(Slanje.pref(Main.this).getLong("primljeno", 0)); }
        /** Ishod stiže u vezaPoslano() u app.js. */
        @JavascriptInterface public void vezaSalji(String uredjaj, final String vrijeme, String tekst) {
            final boolean ok = Slanje.stavi(Main.this, uredjaj, Long.parseLong(vrijeme), tekst);
            Slanje.RED.execute(new Runnable() { @Override public void run() { if (ok) Slanje.posalji(Main.this); else js("vezaPoslano(-1," + vrijeme + ")"); } });
        }
        /** Spisak imena i vrijeme zadnjeg slanja s ovog telefona iz baze; ishod stiže u vezaSpisak() u app.js, uz tajnu veze na koju se odnosi. */
        @JavascriptInterface public void vezaSpisak(final String uredjaj) {
            Slanje.RED.execute(new Runnable() { @Override public void run() {
                String tajna = Slanje.pref(Main.this).getString("tajna", "");
                Veza v = Slanje.veza(Main.this);
                if (v == null) return;
                Veza.Odgovor s = v.spisak(), t = s.ok() ? v.vrijeme(uredjaj) : s;
                js("vezaSpisak(" + (t.ok() ? 200 : t.kod) + "," + JSONObject.quote(s.tekst) + "," + JSONObject.quote(t.tekst) + "," + JSONObject.quote(tajna) + ")");
            } });
        }
        /** Tekst kopiran u Viberu; stiže u zalijepljeno() u app.js. */
        @JavascriptInterface public void zalijepi() {
            runOnUiThread(new Runnable() { @Override public void run() {
                CharSequence t = "";
                try { ClipData d = getSystemService(ClipboardManager.class).getPrimaryClip(); if (d != null && d.getItemCount() > 0) t = d.getItemAt(0).coerceToText(Main.this); } catch (RuntimeException e) { /* prazan tekst: app.js javlja grešku */ }
                js("zalijepljeno(" + JSONObject.quote(String.valueOf(t)) + ")");
            } });
        }

        /** Otvara Viber s fajlom; ko ga dobija, bira i potvrđuje čovjek. */
        @JavascriptInterface public void posalji(final String ime, String podaci) {
            try (OutputStream o = new FileOutputStream(Fajl.fajl(Main.this))) { o.write(podaci.getBytes("UTF-8")); } catch (IOException e) { js("nijePoslano()"); return; }
            final Uri u = Fajl.uri(ime);
            runOnUiThread(new Runnable() { @Override public void run() {
                Intent i = new Intent(Intent.ACTION_SEND).setType("application/json").putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                i.setClipData(ClipData.newRawUri("", u));
                for (String t : new String[] { "application/json", "*/*" }) try { startActivity(new Intent(i).setType(t).setPackage(VIBER)); return; } catch (RuntimeException e) { /* Viber ne prima taj tip ili ga nema */ }
                try { startActivity(Intent.createChooser(i, null)); } catch (RuntimeException e) { js("nijePoslano()"); }
            } });
        }
    }

    @Override protected void onActivityResult(int code, int result, Intent d) {
        if (code == PICK && result == RESULT_OK && d != null && d.getData() != null) procitaj(d.getData());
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
