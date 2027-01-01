package app.troskovi.licni;

import android.app.*;
import android.content.*;
import android.hardware.biometrics.BiometricPrompt;
import android.net.Uri;
import android.os.*;
import android.webkit.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.*;
import org.json.*;

/** Prikazuje stranicu iz paketa. Ništa se ne učitava s interneta, a aplikacija nema ni dozvolu za njega. */
public class Main extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final int OTKLJUCAJ = 1, KOPIJA = 2, VRATI = 3, IZVOZ = 4, PDF = 5;
    private WebView web;
    private boolean spremna, unos, faktura;
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private final Handler h = new Handler(Looper.getMainLooper());
    private final Runnable kopija = new Runnable() { @Override public void run() { kopiraj(); } };

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.setBackgroundColor(0xff090b13);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setAllowFileAccess(false);
        s.setBlockNetworkLoads(true);
        web.addJavascriptInterface(new Most(), "Native");
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                String p = r.getUrl().getPath();
                if (HOST.equals(r.getUrl().getHost()) && p != null) {
                    String f = p.length() < 2 ? "index.html" : p.substring(1);
                    if (f.equals("faktura.pdf")) try { return new WebResourceResponse("application/pdf", null, new FileInputStream(pdf())); } catch (IOException e) { /* nema ga */ }
                    try { return new WebResourceResponse(mime(f), "utf-8", getAssets().open(f)); } catch (IOException e) { /* nema takvog fajla */ }
                }
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0]));
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !HOST.equals(r.getUrl().getHost()); }
            @Override public void onPageFinished(WebView v, String u) { spremna = true; otvoriUnos(); otvoriFakturu(); }
        });
        setContentView(web);
        if (Build.VERSION.SDK_INT >= 33) setRecentsScreenshotEnabled(false); // iznosi se ne vide u spisku otvorenih aplikacija
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != 0) requestPermissions(new String[] { "android.permission.POST_NOTIFICATIONS" }, 1);
        if (state == null && (getIntent().getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) == 0) { unos = getIntent().getBooleanExtra("unos", false); podijeljeno(getIntent()); }
        web.loadUrl("https://" + HOST + "/");
    }

    /** Dodir na podsjetnik; dok se stranica učitava, čeka se. */
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); if (i.getBooleanExtra("unos", false)) { unos = true; otvoriUnos(); } podijeljeno(i); }
    private void otvoriUnos() { if (unos && spremna) { unos = false; js("otvoriUnos()"); } }

    /** PDF podijeljen iz druge aplikacije. Kopira se u privatni keš, a čita ga faktura.js. */
    private void podijeljeno(Intent i) {
        if (!Intent.ACTION_SEND.equals(i.getAction())) return;
        Uri u = null;
        try { u = i.getParcelableExtra(Intent.EXTRA_STREAM); } catch (RuntimeException e) { /* neispravan sadržaj */ }
        if (u != null && "content".equals(u.getScheme())) uzmiPdf(u);
    }
    private File pdf() { return new File(getCacheDir(), "faktura"); }
    private void uzmiPdf(final Uri u) {
        io.execute(new Runnable() { @Override public void run() {
            pdf().delete();
            try (InputStream in = getContentResolver().openInputStream(u); OutputStream o = new FileOutputStream(pdf())) {
                byte[] b = new byte[16384]; long uk = 0;
                for (int n; in != null && (n = in.read(b)) > 0; ) { if ((uk += n) > 30000000) throw new IOException(); o.write(b, 0, n); }
            } catch (IOException | RuntimeException e) { pdf().delete(); } // stranica javlja da se ne može pročitati
            runOnUiThread(new Runnable() { @Override public void run() { faktura = true; otvoriFakturu(); } });
        } });
    }
    private void otvoriFakturu() { if (faktura && spremna) { faktura = false; js("stiglaFaktura()"); } }

    private static String mime(String f) {
        return f.endsWith(".html") ? "text/html" : f.endsWith(".js") || f.endsWith(".mjs") ? "text/javascript" : f.endsWith(".css") ? "text/css" : f.endsWith(".woff2") ? "font/woff2" : "application/octet-stream";
    }

    private void js(final String k) { runOnUiThread(new Runnable() { @Override public void run() { if (web != null && spremna) web.evaluateJavascript(k, null); } }); }
    private void javi(String t) { js("javi(" + JSONObject.quote(t) + ")"); }

    @Override protected void onStart() { super.onStart(); js("naPovratak()"); if (Podaci.cekaKopija(this)) kopiraj(); }
    @Override protected void onStop() { js("naIzlaz()"); h.removeCallbacks(kopija); if (Podaci.cekaKopija(this)) kopiraj(); super.onStop(); }
    @Override public void onRequestPermissionsResult(int q, String[] p, int[] g) { js("osvjezi()"); }
    @Override public void onBackPressed() {
        web.evaluateJavascript("self.nazad?nazad():false", new ValueCallback<String>() { @Override public void onReceiveValue(String v) { if (!"true".equals(v)) moveTaskToBack(true); } });
    }

    private void kopiraj() {
        final Context c = getApplicationContext();
        try { io.execute(new Runnable() { @Override public void run() { if (Podaci.cekaKopija(c)) { Podaci.kopiraj(c); js("osvjezi()"); } } }); } catch (RejectedExecutionException e) { /* pri sljedećem otvaranju */ }
    }

    /* ---- Otključavanje podešavanja: otisak ili lice, a ako ne uspije, PIN telefona ---- */
    private void ishod(String s) { js("otkljucaj('" + s + "')"); }
    private void otkljucaj() {
        KeyguardManager km = getSystemService(KeyguardManager.class);
        if (!km.isDeviceSecure()) { ishod("nema"); return; }
        try {
            if (Build.VERSION.SDK_INT >= 30) {
                new BiometricPrompt.Builder(this).setTitle("Potvrdi da si ovo ti").setDescription("Raspoloživi novac i podešavanja su zaključani.").setConfirmationRequired(false)
                    .setAllowedAuthenticators(0xff | 0x8000).build() // BIOMETRIC_WEAK | DEVICE_CREDENTIAL
                    .authenticate(new CancellationSignal(), getMainExecutor(), new BiometricPrompt.AuthenticationCallback() {
                        @Override public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult r) { ishod("da"); }
                        @Override public void onAuthenticationError(int k, CharSequence t) { ishod("ne"); }
                    });
            } else startActivityForResult(km.createConfirmDeviceCredentialIntent("Potvrdi da si ovo ti", "Raspoloživi novac i podešavanja su zaključani."), OTKLJUCAJ);
        } catch (RuntimeException e) { ishod("ne"); }
    }

    @Override protected void onActivityResult(int q, int r, Intent d) {
        super.onActivityResult(q, r, d);
        if (q == OTKLJUCAJ) { ishod(r == RESULT_OK ? "da" : "ne"); return; }
        final Uri u = r == RESULT_OK && d != null ? d.getData() : null;
        if (u == null) return;
        if (q == KOPIJA) { if (Podaci.ukljuci(this, u)) kopiraj(); else javi("Ovo mjesto ne dozvoljava stalni pristup. Izaberi Google Drive."); }
        else if (q == PDF) uzmiPdf(u);
        else if (q == IZVOZ) io.execute(new Runnable() { @Override public void run() {
            boolean ok = false;
            try (InputStream in = new FileInputStream(izvoz()); OutputStream o = getContentResolver().openOutputStream(u, "wt")) {
                byte[] b = new byte[16384]; for (int n; o != null && (n = in.read(b)) > 0; ) o.write(b, 0, n);
                ok = o != null;
            } catch (IOException | RuntimeException e) { ok = false; }
            izvoz().delete();
            javi(ok ? "Fajl je sačuvan." : "Fajl nije sačuvan. Probaj ponovo.");
        } });
        else if (q == VRATI) io.execute(new Runnable() { @Override public void run() {
            String t = "";
            try (InputStream in = getContentResolver().openInputStream(u)) {
                ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[16384];
                for (int n; (n = in.read(b)) > 0 && o.size() < 20000000; ) o.write(b, 0, n);
                t = new String(o.toByteArray(), StandardCharsets.UTF_8);
            } catch (IOException | RuntimeException e) { /* prazan tekst: app.js javlja grešku */ }
            js("vraceno(" + JSONObject.quote(t) + ")");
        } });
    }

    private File izvoz() { return new File(getCacheDir(), "izvoz"); }
    private void pokreni(final Intent i, final int q) {
        runOnUiThread(new Runnable() { @Override public void run() { try { startActivityForResult(i, q); } catch (ActivityNotFoundException e) { javi("Na telefonu nema birača fajlova."); } } });
    }

    /** Pozivi iz app.js; stižu na pozadinskoj niti. */
    class Most {
        @JavascriptInterface public String load() throws IOException { return Podaci.citaj(Main.this); }
        @JavascriptInterface public boolean save(String t) {
            if (!Podaci.pisi(Main.this, t)) return false;
            try { Jutro.zakazi(Main.this); } catch (RuntimeException e) { /* obavještenje ne smije pokvariti čuvanje */ }
            h.removeCallbacks(kopija);
            if (Podaci.cekaKopija(Main.this)) h.postDelayed(kopija, 3000);
            return true;
        }
        @JavascriptInterface public void unlock() { runOnUiThread(new Runnable() { @Override public void run() { otkljucaj(); } }); }
        @JavascriptInterface public boolean notifOk() { return getSystemService(NotificationManager.class).areNotificationsEnabled(); }
        @JavascriptInterface public void notifSettings() { pokreni(new Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, getPackageName()), 0); }
        @JavascriptInterface public void notifTest() {
            try {
                JSONObject s = new JSONObject(Podaci.citaj(Main.this));
                if (Racun.vrijeme(s) != null) Jutro.prikazi(Main.this, s);
                if (Racun.sati(s) != null) Jutro.podsjeti(Main.this);
            } catch (IOException | JSONException e) { javi("Prvo upiši bar jedan trošak."); }
        }
        @JavascriptInterface public void saveFile(String ime, String b64) {
            try (OutputStream o = new FileOutputStream(izvoz())) { o.write(android.util.Base64.decode(b64, android.util.Base64.DEFAULT)); } catch (IOException e) { javi("Fajl nije sačuvan. Provjeri ima li na telefonu mjesta."); return; }
            pokreni(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet").putExtra(Intent.EXTRA_TITLE, ime), IZVOZ);
        }
        /** Otvara Viber ili WhatsApp s upisanom porukom; razgovor bira i slanje potvrđuje korisnik. */
        @JavascriptInterface public void send(final String app, final String t) {
            runOnUiThread(new Runnable() { @Override public void run() {
                for (String p : "viber".equals(app) ? new String[] { "com.viber.voip" } : new String[] { "com.whatsapp", "com.whatsapp.w4b" })
                    try { startActivity(new Intent(Intent.ACTION_SEND).setType("text/plain").setPackage(p).putExtra(Intent.EXTRA_TEXT, t)); return; } catch (ActivityNotFoundException e) { /* probaj sljedeću */ }
                js("toast(" + JSONObject.quote(("viber".equals(app) ? "Viber" : "WhatsApp") + " nije instaliran na ovom telefonu.") + ")");
            } });
        }
        @JavascriptInterface public String backupInfo() { return Podaci.stanje(Main.this); }
        @JavascriptInterface public void backupPick() { pokreni(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json").putExtra(Intent.EXTRA_TITLE, "troskovi-kopija.json"), KOPIJA); }
        @JavascriptInterface public void backupOff() { Podaci.iskljuci(Main.this, ""); }
        @JavascriptInterface public void pickPdf() { pokreni(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/pdf"), PDF); }
        @JavascriptInterface public void restorePick() { pokreni(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), VRATI); }
    }

    @Override protected void onDestroy() { h.removeCallbacks(kopija); io.shutdown(); web.destroy(); web = null; super.onDestroy(); }
}
