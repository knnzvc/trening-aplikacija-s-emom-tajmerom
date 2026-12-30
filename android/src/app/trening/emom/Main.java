package app.trening.emom;

import android.app.Activity;
import android.app.NotificationManager;
import android.content.*;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.*;
import org.json.JSONArray;
import org.json.JSONObject;

/** Prikazuje stranicu iz paketa (assets). Ništa se ne učitava s interneta. */
public class Main extends Activity {
    static final String HOST = "appassets.androidplatform.net", BASE = "https://" + HOST + "/";
    private WebView web;
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private boolean ziv = true;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        web = new WebView(this);
        web.setBackgroundColor(0xff0b0a08);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        web.setWebChromeClient(new WebChromeClient());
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
        web.addJavascriptInterface(new Most(), "Android");
        setContentView(web);
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != 0)
            requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 1);
        web.loadUrl(BASE);
    }

    static String mime(String f) {
        return f.endsWith(".html") ? "text/html" : f.endsWith(".js") ? "text/javascript" : f.endsWith(".css") ? "text/css"
            : f.endsWith(".woff2") ? "font/woff2" : "application/octet-stream";
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("self.nazad?nazad():false", new ValueCallback<String>() {
            @Override public void onReceiveValue(String handled) { if (!"true".equals(handled)) moveTaskToBack(true); }
        });
    }

    private void js(final String code) {
        runOnUiThread(new Runnable() { @Override public void run() { if (ziv) web.evaluateJavascript(code, null); } });
    }
    private void drive(String what, String data) { js("self.drive&&drive(" + JSONObject.quote(what) + "," + (data == null ? "null" : JSONObject.quote(data)) + ")"); }
    private SharedPreferences sp() { return Podsjetnik.sp(this); }

    @Override protected void onResume() { super.onResume(); js("self.naPovratak&&naPovratak()"); }
    @Override protected void onPause() { js("self.naPauzu&&naPauzu()"); super.onPause(); }
    @Override public void onRequestPermissionsResult(int q, String[] p, int[] g) {
        // kad telefon više ne prikazuje pitanje, dozvola se daje u postavkama aplikacije
        if (q == 4 && g.length > 0 && g[0] != 0 && !shouldShowRequestPermissionRationale(p[0])) {
            android.widget.Toast.makeText(this, "Dozvolu uključi ovdje, pod Dozvole.", android.widget.Toast.LENGTH_LONG).show();
            startActivity(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())));
        }
        js("self.naPovratak&&naPovratak()");
    }

    @Override protected void onActivityResult(int req, int res, Intent d) {
        super.onActivityResult(req, res, d);
        if (res != RESULT_OK || d == null || d.getData() == null) return;
        Uri u = d.getData();
        try {
            getContentResolver().takePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            sp().edit().putString("uri", u.toString()).commit();
            drive(req == 11 ? "novi" : "postojeci", u.getAuthority());
        } catch (SecurityException e) { drive("greska", "Ovo mjesto ne dozvoljava stalni pristup. Izaberi Google Drive."); }
    }

    /** Funkcije koje stranica zove kao Android.xxx(). Učitava se samo stranica iz paketa. */
    class Most {
        @JavascriptInterface public void raspored(String json) {
            synchronized (Podsjetnik.class) {
                SharedPreferences s = sp();
                SharedPreferences.Editor e = s.edit().putString("list", json);
                if (!s.contains("last")) e.putLong("last", System.currentTimeMillis());
                Set<String> done = Podsjetnik.set(Main.this, "done"), keep = new HashSet<>();
                String old = java.time.LocalDate.now().minusDays(10).toString();
                // označena kupovina prigušuje podsjetnike samo dok je stranica ne preuzme (uzmi)
                Set<String> ceka = Podsjetnik.set(Main.this, "pending");
                for (String k : done) if (k.startsWith("z") ? ceka.contains(k) : k.substring(k.indexOf(':') + 1).compareTo(old) >= 0) keep.add(k);
                e.putStringSet("done", keep).commit();
            }
            Podsjetnik.obradi(Main.this);
        }
        /** Šta je označeno dugmetom u obavještenju, kao ["kre:2026-12-28"]. */
        @JavascriptInterface public String uzmi() {
            synchronized (Podsjetnik.class) {
                Set<String> p = Podsjetnik.set(Main.this, "pending");
                sp().edit().remove("pending").commit();
                return new JSONArray(p).toString();
            }
        }
        @JavascriptInterface public void skloni(String k) { Podsjetnik.skloni(Main.this, k); }
        @JavascriptInterface public boolean dozvola() { return getSystemService(NotificationManager.class).areNotificationsEnabled(); }
        @JavascriptInterface public void postavke() {
            startActivity(new Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, getPackageName()));
        }
        /** Otvara Claude s gotovim pitanjem; pitanje je i u međuspremniku. */
        @JavascriptInterface public void pitaj(final String q) {
            runOnUiThread(new Runnable() { @Override public void run() {
                getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("Pitanje", q));
                try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://claude.ai/new?q=" + Uri.encode(q)))); }
                catch (ActivityNotFoundException e) { drive("greska", "Na telefonu nema preglednika."); }
            }});
        }
        /** Pretraga vježbe na YouTubeu: otvara YouTube aplikaciju, a ako je nema, preglednik. */
        @JavascriptInterface public void video(final String q) {
            runOnUiThread(new Runnable() { @Override public void run() {
                try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://www.youtube.com/results?search_query=" + Uri.encode(q)))); }
                catch (ActivityNotFoundException e) { android.widget.Toast.makeText(Main.this, "Na telefonu nema YouTubea ni preglednika.", android.widget.Toast.LENGTH_LONG).show(); }
            }});
        }
        /* ---------- mir tokom treninga ---------- */
        @JavascriptInterface public void mir(boolean traje) { if (traje) Mir.ukljuci(Main.this); else Mir.iskljuci(Main.this); }
        @JavascriptInterface public String mirInfo() {
            SharedPreferences s = Mir.sp(Main.this);
            try {
                return new JSONObject().put("api", Build.VERSION.SDK_INT).put("poz", s.getBoolean("poz", false)).put("sms", s.getBoolean("sms", false)).put("obav", s.getBoolean("obav", false))
                    .put("txt", s.getString("txt", Mir.TEKST)).put("uloga", Mir.uloga(Main.this)).put("kont", Mir.ima(Main.this, "android.permission.READ_CONTACTS"))
                    .put("slanje", Mir.ima(Main.this, "android.permission.SEND_SMS")).put("tisina", Mir.nm(Main.this).isNotificationPolicyAccessGranted()).toString();
            } catch (org.json.JSONException e) { return "{}"; }
        }
        @JavascriptInterface public void mirPostavi(String k, boolean on) {
            if (!"poz".equals(k) && !"sms".equals(k) && !"obav".equals(k)) return;
            synchronized (Podsjetnik.class) {
                Mir.sp(Main.this).edit().putBoolean(k, on).commit();
                if ("obav".equals(k) && !on) Mir.vratiFilter(Main.this);
            }
        }
        @JavascriptInterface public void mirTekst(String t) { Mir.sp(Main.this).edit().putString("txt", t.trim().isEmpty() ? Mir.TEKST : t.trim()).commit(); }
        /** Otvara sistemsko pitanje za prvu dozvolu koja nedostaje. */
        @JavascriptInterface public void mirDozvola(final String k) {
            runOnUiThread(new Runnable() { @Override public void run() {
                try {
                    if ("obav".equals(k)) startActivity(new Intent(android.provider.Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS));
                    else if ("sms".equals(k)) requestPermissions(new String[]{"android.permission.SEND_SMS"}, 4);
                    else if (Build.VERSION.SDK_INT >= 29 && !Mir.uloga(Main.this))
                        startActivityForResult(getSystemService(android.app.role.RoleManager.class).createRequestRoleIntent("android.app.role.CALL_SCREENING"), 13);
                    else requestPermissions(new String[]{"android.permission.READ_CONTACTS"}, 4);
                } catch (ActivityNotFoundException e) { drive("greska", "Ovaj telefon nema tu postavku."); }
            }});
        }
        @JavascriptInterface public String mirPozivi() { return Mir.sp(Main.this).getString("log", "[]"); }
        @JavascriptInterface public void mirOcisti() { synchronized (Podsjetnik.class) { Mir.sp(Main.this).edit().remove("log").commit(); } }
        /** Otvara birač s upisanim brojem; poziv započinje korisnik. */
        @JavascriptInterface public void zovi(final String broj) {
            runOnUiThread(new Runnable() { @Override public void run() {
                try { startActivity(new Intent(Intent.ACTION_DIAL, Uri.fromParts("tel", broj, null))); } catch (ActivityNotFoundException e) { drive("greska", "Na telefonu nema aplikacije za pozive."); }
            }});
        }
        @JavascriptInterface public String driveInfo() { String u = sp().getString("uri", ""); return u.isEmpty() ? "" : Uri.parse(u).getAuthority(); }
        @JavascriptInterface public void driveNovi() { biraj(new Intent(Intent.ACTION_CREATE_DOCUMENT).setType("application/json").putExtra(Intent.EXTRA_TITLE, "trening-napredak.json"), 11); }
        @JavascriptInterface public void drivePostojeci() { biraj(new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*"), 12); }
        private void biraj(final Intent i, final int q) {
            runOnUiThread(new Runnable() { @Override public void run() {
                try { startActivityForResult(i.addCategory(Intent.CATEGORY_OPENABLE), q); }
                catch (ActivityNotFoundException e) { drive("greska", "Na telefonu nema birača fajlova."); }
            }});
        }
        @JavascriptInterface public void driveOdvoji() {
            String u = sp().getString("uri", "");
            sp().edit().remove("uri").commit();
            try { if (!u.isEmpty()) getContentResolver().releasePersistableUriPermission(Uri.parse(u), Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION); }
            catch (SecurityException e) { /* dozvola je već ukinuta */ }
        }
        @JavascriptInterface public void driveCitaj() {
            final String u = sp().getString("uri", "");
            io.execute(new Runnable() { @Override public void run() {
                try (InputStream in = getContentResolver().openInputStream(Uri.parse(u))) {
                    if (in == null) throw new IOException("prazno");
                    ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[16384];
                    for (int n; (n = in.read(b)) > 0; ) { o.write(b, 0, n); if (o.size() > 20000000) throw new IOException("prevelik fajl"); }
                    drive("procitano", o.toString("UTF-8"));
                } catch (Exception e) { drive("procitano", null); }
            }});
        }
        @JavascriptInterface public void drivePisi(final String text) {
            final String u = sp().getString("uri", "");
            io.execute(new Runnable() { @Override public void run() {
                try (OutputStream out = getContentResolver().openOutputStream(Uri.parse(u), "wt")) {
                    if (out == null) throw new IOException("nema pristupa");
                    out.write(text.getBytes(StandardCharsets.UTF_8)); out.flush();
                } catch (Exception e) { drive("upisano", null); return; }
                drive("upisano", "ok");
            }});
        }
    }

    @Override protected void onDestroy() { ziv = false; io.shutdown(); web.destroy(); super.onDestroy(); }
}
