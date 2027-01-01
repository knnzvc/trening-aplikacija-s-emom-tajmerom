package app.gradiliste.sati;

import android.app.job.*;
import android.content.*;
import android.os.*;
import android.webkit.*;
import app.gradiliste.veza.Veza;
import java.io.IOException;
import java.util.*;
import java.util.concurrent.*;
import org.json.*;

/**
 * Gorivo s drugog telefona i odgovori betonare dok aplikacija nije otvorena: svakih 15 minuta (češće Android ne dozvoljava) pita bazu ima li nešto novo. Upisuje ga ista stranica kao i inače (app.js),
 * samo bez ekrana, pa obavještenja o sipanju i o tome da je neko nasuo više od predviđenog ne čekaju da se aplikacija otvori.
 */
public class Pozadina extends JobService {
    static final int POSAO = 2;
    /** Sve što ide na internet, jedno po jedno. */
    static final ExecutorService RED = Executors.newSingleThreadExecutor();
    /** Posao koji upravo upisuje; samo na glavnoj niti. */
    private static Pozadina radi;
    private final Handler glavna = new Handler(Looper.getMainLooper());
    private JobParameters posao;
    private WebView web;

    static void zakazi(Context c) {
        JobScheduler js = c.getSystemService(JobScheduler.class);
        JobInfo j = js.getPendingJob(POSAO);
        if (j == null || j.getIntervalMillis() != 15 * 60000L) // do verzije 7.2 je bilo pola sata
            js.schedule(new JobInfo.Builder(POSAO, new ComponentName(c, Pozadina.class)).setPeriodic(15 * 60000L).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true).build());
    }
    static void otkazi(Context c) { c.getSystemService(JobScheduler.class).cancel(POSAO); }

    /** Vrijeme zadnjeg upisanog slanja sa svakog telefona: {telefon: vrijeme}, iz sipac.zadnji u app.js. */
    static JSONObject poznato(JSONObject sipac) throws JSONException {
        JSONObject r = new JSONObject(), z = sipac.optJSONObject("zadnji");
        if (z != null) for (Iterator<String> i = z.keys(); i.hasNext(); ) {
            String tel = i.next();
            JSONObject x = z.optJSONObject(tel);
            long t = 0;
            if (x != null) for (Iterator<String> j = x.keys(); j.hasNext(); ) t = Math.max(t, x.optLong(j.next()));
            r.put(tel, t);
        }
        return r;
    }

    /** Vrijeme zadnjeg odgovora sa svakog telefona betonare, iz beton.st u beton.js. */
    static JSONObject poznatoB(JSONObject beton) throws JSONException {
        JSONObject r = new JSONObject(), z = beton.optJSONObject("st");
        if (z != null) for (Iterator<String> i = z.keys(); i.hasNext(); ) { String tel = i.next(); JSONObject x = z.optJSONObject(tel); r.put(tel, x == null ? 0 : x.optLong("t")); }
        return r;
    }

    /* Narudžbe koje još nisu stigle u bazu, da odu i kad se aplikacija zatvori prije nego što bude interneta */
    private static SharedPreferences objava(Context c) { return c.getSharedPreferences("beton", MODE_PRIVATE); }
    static synchronized void cekaObjava(Context c, String baza, String tajna, String x) { objava(c).edit().putString("baza", baza).putString("tajna", tajna).putString("x", x).commit(); }
    static synchronized void objavljeno(Context c, String x) { if (x.equals(objava(c).getString("x", ""))) objava(c).edit().clear().commit(); }
    private static void posaljiObjavu(Context c) {
        String baza = objava(c).getString("baza", ""), tajna = objava(c).getString("tajna", ""), x = objava(c).getString("x", "");
        if (!x.isEmpty() && Veza.ispravna(baza) && new Veza(baza, tajna).objaviSpisak(x, System.currentTimeMillis()).ok()) objavljeno(c, x);
    }

    /** Šta je novo u bazi: tekst za vezaStiglo() u app.js (dio = sipac) ili betonStiglo() u beton.js (dio = beton), null ako nema ništa ili baza ne odgovara, prazan tekst ako ta veza nije uključena. */
    private static String novo(String podaci, String dio) {
        try {
            JSONObject s = podaci.isEmpty() ? null : new JSONObject(podaci).optJSONObject(dio), v = s == null ? null : s.optJSONObject("veza");
            if (v == null || !Veza.ispravna(v.optString("url"))) return "";
            Veza.Odgovor o = new Veza(v.getString("url"), v.getString("tajna")).novo(dio.equals("beton") ? poznatoB(s) : poznato(s));
            return o.ok() && !o.tekst.equals("{}") ? o.tekst : null;
        } catch (JSONException e) { return null; }
    }

    @Override public boolean onStartJob(final JobParameters p) {
        posao = p;
        RED.execute(new Runnable() { @Override public void run() {
            String t = null, b = null;
            posaljiObjavu(Pozadina.this);
            try { String x = Podaci.citaj(Pozadina.this); t = novo(x, "sipac"); b = novo(x, "beton"); } catch (IOException e) { /* sljedeći put */ }
            final String novo = t, beton = b;
            glavna.post(new Runnable() { @Override public void run() { if (posao == p) predaj(novo, beton); } });
        } });
        return true;
    }

    private void predaj(String t, String b) {
        boolean ima = t != null && !t.isEmpty(), imaB = b != null && !b.isEmpty();
        if (!ima && !imaB) {
            if (t != null && b != null) otkazi(this); // nijedna veza nije uključena
            kraj();
            return;
        }
        if (!ima) t = "{}";
        if (!imaB) b = "{}";
        if (Main.otvorena != null) Main.otvorena.gorivo(t, b, new Runnable() { @Override public void run() { kraj(); } });
        else upisi(t, b);
    }

    /** Stranica bez ekrana. Kad se u međuvremenu otvori aplikacija, sklanja se, a novo gorivo onda preuzme aplikacija. */
    private void upisi(String t, String b) {
        radi = this;
        Podaci.preuzmi(this);
        try {
            web = new WebView(getApplicationContext());
            web.getSettings().setJavaScriptEnabled(true);
            web.getSettings().setAllowFileAccess(false);
            web.getSettings().setBlockNetworkLoads(true);
            web.addJavascriptInterface(new Most(getApplicationContext(), t, b), "Native");
            web.setWebViewClient(new WebViewClient() {
                @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return Main.izPaketa(getApplicationContext(), r); }
                @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
                @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { kraj(); return true; }
            });
            web.loadUrl(Main.BASE);
        } catch (RuntimeException | LinkageError e) { kraj(); return; } // npr. dok se WebView na telefonu ažurira
        final JobParameters ovaj = posao;
        glavna.postDelayed(new Runnable() { @Override public void run() { if (posao == ovaj) kraj(); } }, 60000);
    }

    /** Poziva i Main kad se otvara, prije nego što pročita podatke. */
    static void skloni() { if (radi != null) radi.kraj(); }

    private void kraj() {
        if (web != null) { web.destroy(); web = null; }
        if (radi == this) radi = null;
        JobParameters p = posao;
        posao = null;
        if (p != null) jobFinished(p, false);
    }

    @Override public boolean onStopJob(JobParameters p) { posao = null; kraj(); return false; }

    /** Samo ono što treba za upis goriva; app.js po pozadina() zna da nema ekrana. */
    class Most {
        private final Context c;
        private final String novo, beton;
        Most(Context c, String novo, String beton) { this.c = c; this.novo = novo; this.beton = beton; }

        @JavascriptInterface public String load() throws IOException { return Podaci.citaj(c); }
        @JavascriptInterface public boolean save(String t) {
            boolean ok = Podaci.pisi(c, Pozadina.this, t);
            if (ok) AutoKopija.izmijenjeno(c);
            return ok;
        }
        @JavascriptInterface public boolean fuelAlert(String naslov, String tekst, boolean novo) { return Podsjetnik.gorivo(c, naslov, tekst, novo); }
        @JavascriptInterface public void fuelIn(String l) { Podsjetnik.sipanja(c, l); }
        @JavascriptInterface public void vezaUzmi(String baza, String tajna, String poznato) { /* već je preuzeto */ }
        @JavascriptInterface public void betonIn(String l) { Podsjetnik.beton(c, l); }
        @JavascriptInterface public void betonUzmi(String baza, String tajna, String poznato) { /* već je preuzeto */ }
        @JavascriptInterface public String pozadina() { return novo; }
        @JavascriptInterface public String pozadinaB() { return beton; }
        @JavascriptInterface public void gotovo() { glavna.post(new Runnable() { @Override public void run() { kraj(); } }); }
    }
}
