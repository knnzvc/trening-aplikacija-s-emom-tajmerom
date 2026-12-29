package app.gradiliste.sati;

import android.app.Activity;
import android.app.UiModeManager;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.graphics.drawable.ColorDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.ContactsContract.CommonDataKinds.Phone;
import android.provider.MediaStore;
import android.util.Base64;
import android.provider.OpenableColumns;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.*;
import app.gradiliste.veza.Veza;
import java.io.*;
import java.util.*;
import org.json.*;

/** Prikazuje stranicu iz paketa (assets) i čuva podatke u fajl. Stranica nema pristup internetu; koristi ga samo veza/Veza.java, za bazu preko koje stiže gorivo s drugog telefona. */
public class Main extends Activity {
    static final String HOST = "appassets.androidplatform.net", BASE = "https://" + HOST + "/";
    static final int SAVE = 1, PICK = 2, SHOT = 3, GALLERY = 4, AUTO = 6, IMENIK = 7, EXCEL = 8;
    /** Otvorena aplikacija; dok je ima, novo gorivo upisuje ona, a ne Pozadina. */
    static volatile Main otvorena;
    private WebView web;
    private boolean ready;
    private final List<String> queue = new ArrayList<>();
    /** Šta se čeka od druge aplikacije; preživljava gašenje dok je kamera otvorena. */
    private String saveName = "", saveType = "", photoId = "";

    @Override protected void onCreate(Bundle state) {
        if (tamno()) setTheme(R.style.D);
        super.onCreate(state);
        if (state != null) { saveName = state.getString("saveName", ""); saveType = state.getString("saveType", ""); photoId = state.getString("photoId", ""); }
        Pozadina.skloni();
        Podaci.preuzmi(this);
        otvorena = this;
        web = new WebView(this);
        if (tamno()) web.setBackgroundColor(TAMNA);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setAllowFileAccess(false);
        s.setBlockNetworkLoads(true);
        web.addJavascriptInterface(new Bridge(), "Native");
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return izPaketa(Main.this, r); }
            @Override public void onPageFinished(WebView v, String url) {
                ready = true;
                for (String code : queue) web.evaluateJavascript(code, null);
                queue.clear();
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return !HOST.equals(r.getUrl().getHost());
            }
        });
        if (Build.VERSION.SDK_INT >= 35 && getApplicationInfo().targetSdkVersion >= 35) { // Android tada crta stranicu i ispod traka telefona, pa joj se ostavi mjesto
            android.widget.FrameLayout okvir = new android.widget.FrameLayout(this);
            okvir.setBackgroundColor(0xff1a3e62);
            okvir.addView(web);
            okvir.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
                @Override public WindowInsets onApplyWindowInsets(View v, WindowInsets w) {
                    android.graphics.Insets n = w.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                    v.setPadding(n.left, n.top, n.right, n.bottom);
                    return WindowInsets.CONSUMED;
                }
            });
            setContentView(okvir);
        } else setContentView(web);
        web.loadUrl(BASE);
        Podsjetnik.zakazi(this);
        AutoKopija.zakazi(this);
        if (state == null && (getIntent().getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) == 0) izObavjestenja(getIntent());
        if (state == null && Podsjetnik.ukljucen(this)) traziDozvolu();
    }

    /** Tamna tema iz podešavanja aplikacije: pozadina dok se stranica učitava, padajući meniji i početni ekran telefona. */
    private static final int TAMNA = 0xff0e1a27;
    private boolean tamno() { return getPreferences(MODE_PRIVATE).getBoolean("tamno", false); }
    private void tema(boolean t) {
        setTheme(t ? R.style.D : R.style.T);
        web.setBackgroundColor(t ? TAMNA : 0xffffffff);
        int traka = 0xff1a3e62; // kao u stilovima; bez ovoga bi se promijenile tek pri sljedećem otvaranju
        getWindow().setStatusBarColor(traka);
        getWindow().setNavigationBarColor(traka);
        getWindow().setBackgroundDrawable(new ColorDrawable(t ? TAMNA : 0xffffffff));
        if (Build.VERSION.SDK_INT >= 31) ((UiModeManager) getSystemService(UI_MODE_SERVICE)).setApplicationNightMode(t ? UiModeManager.MODE_NIGHT_YES : UiModeManager.MODE_NIGHT_AUTO);
    }

    private void traziDozvolu() {
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED)
            requestPermissions(new String[] { "android.permission.POST_NOTIFICATIONS" }, 5);
    }

    @Override public void onRequestPermissionsResult(int code, String[] p, int[] r) {
        if (code != IMENIK) { js("self.osvjezi&&osvjezi()"); return; }
        if (r.length > 0 && r[0] == PackageManager.PERMISSION_GRANTED) citajImenik(); else js("imenik(null)");
    }

    /** Imena i brojevi iz imenika idu samo stranici u aplikaciji. */
    private void citajImenik() {
        new Thread(new Runnable() { @Override public void run() {
            JSONArray l = new JSONArray();
            try (Cursor c = getContentResolver().query(Phone.CONTENT_URI, new String[] { Phone.DISPLAY_NAME, Phone.NUMBER }, null, null, null)) {
                while (c != null && c.moveToNext()) if (c.getString(0) != null && c.getString(1) != null) l.put(new JSONObject().put("ime", c.getString(0)).put("broj", c.getString(1).trim()));
            } catch (JSONException | RuntimeException e) { /* pokaže se koliko je pročitano */ }
            js("imenik(" + l + ")");
        } }).start();
    }
    @Override protected void onResume() { super.onResume(); js("self.osvjezi&&osvjezi()"); }
    @Override protected void onStart() { super.onStart(); autoKopija(false); }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); izObavjestenja(i); }
    private void izObavjestenja(Intent i) {
        final Uri u = Intent.ACTION_VIEW.equals(i.getAction()) ? i.getData() : Intent.ACTION_SEND.equals(i.getAction()) ? (Uri) i.getParcelableExtra(Intent.EXTRA_STREAM) : null;
        if (u != null) { primi(u); return; }
        String v = i.getStringExtra("vozilo"), q = i.getStringExtra("kvar");
        if (q != null) { js("self.otvoriKvar&&otvoriKvar(" + JSONObject.quote(q) + ")"); return; }
        if (v != null) js("self.otvoriVozilo&&otvoriVozilo(" + JSONObject.quote(v) + ")");
        else if (i.getBooleanExtra("obroci", false)) js("self.otvoriObroke&&otvoriObroke()");
        else if (i.getBooleanExtra("vecere", false)) js("self.otvoriVecere&&otvoriVecere()");
        else if (i.getBooleanExtra("poruka", false)) js("self.otvoriPoruku&&otvoriPoruku()");
        else if (i.getBooleanExtra("provjera", false)) js("self.otvoriProvjeru&&otvoriProvjeru()");
        else if (i.getBooleanExtra("praznik", false)) js("self.otvoriPraznik&&otvoriPraznik()");
        else if (i.getBooleanExtra("plate", false)) js("self.otvoriPlate&&otvoriPlate()");
        else if (i.getBooleanExtra("naj", false)) js("self.otvoriNajbolje&&otvoriNajbolje()");
        else if (i.getBooleanExtra("kopija", false)) js("self.otvoriKopiju&&otvoriKopiju()");
        else if (i.getBooleanExtra("zadaci", false)) js("self.otvoriZadatke&&otvoriZadatke()");
        else if (i.getBooleanExtra("htz", false)) js("self.otvoriHtz&&otvoriHtz()");
        else if (i.getBooleanExtra("sipanje", false)) js("self.otvoriSipanje&&otvoriSipanje()");
        else if (i.getBooleanExtra("gorivo", false)) js("self.otvoriGorivo&&otvoriGorivo()");
        else if (i.getBooleanExtra("dnevnik", false)) js("self.otvoriDnevnik&&otvoriDnevnik()");
        else if (i.getBooleanExtra("dan", false)) js("self.otvoriDan&&otvoriDan()");
    }

    /** Fajl s gorivom, dodirnut u Viberu ili podijeljen iz druge aplikacije. app.js ga provjeri, upiše i pita samo za ono što ne može znati. */
    private void primi(final Uri u) {
        new Thread(new Runnable() { @Override public void run() {
            String t = "";
            if ("content".equals(u.getScheme())) try (InputStream in = getContentResolver().openInputStream(u)) { t = Kopija.tekst(in, 4 << 20); } catch (IOException | RuntimeException e) { /* prazan tekst: app.js javlja grešku */ }
            js("self.stigloGorivo&&stigloGorivo(" + JSONObject.quote(t) + ")");
        } }).start();
    }

    /** Fajlovi stranice i slike računa; sve ostalo ne postoji. */
    static WebResourceResponse izPaketa(android.content.Context c, WebResourceRequest r) {
        String p = r.getUrl().getPath();
        if (HOST.equals(r.getUrl().getHost()) && p != null) {
            String f = p.length() < 2 ? "index.html" : p.substring(1);
            try {
                if (f.startsWith("racun/")) return new WebResourceResponse("image/jpeg", null, new FileInputStream(Slike.file(c, f.substring(6))));
                return new WebResourceResponse(mime(f), "utf-8", c.getAssets().open(f));
            } catch (IOException e) { /* nema takvog fajla */ }
        }
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0]));
    }

    static String mime(String f) {
        return f.endsWith(".html") ? "text/html" : f.endsWith(".js") ? "text/javascript" : f.endsWith(".css") ? "text/css"
            : f.endsWith(".woff2") ? "font/woff2" : f.endsWith(".webp") ? "image/webp" : "application/octet-stream";
    }

    @Override protected void onSaveInstanceState(Bundle o) {
        super.onSaveInstanceState(o);
        o.putString("saveName", saveName); o.putString("saveType", saveType); o.putString("photoId", photoId);
    }

    private File exportFile() { return new File(getCacheDir(), "izvoz"); }

    /** Pozivi iz app.js; stižu na pozadinskoj niti. */
    class Bridge {
        @JavascriptInterface public String load() throws IOException { return Podaci.citaj(Main.this); }

        @JavascriptInterface public boolean dark() { return tamno(); }
        @JavascriptInterface public void theme(final boolean t) {
            if (t == tamno()) return;
            getPreferences(MODE_PRIVATE).edit().putBoolean("tamno", t).apply();
            runOnUiThread(new Runnable() { @Override public void run() { if (web != null) tema(t); } });
        }

        @JavascriptInterface public boolean save(String t) {
            if (!Podaci.pisi(Main.this, Main.this, t)) return false;
            AutoKopija.izmijenjeno(Main.this);
            try { Podsjetnik.osvjezi(Main.this); } catch (RuntimeException e) { /* obavještenje ne smije pokvariti čuvanje */ }
            return true;
        }

        @JavascriptInterface public void saveFile(String name, String type, String b64) {
            try (OutputStream o = new FileOutputStream(exportFile())) { o.write(Base64.decode(b64, Base64.DEFAULT)); }
            catch (IOException e) { saved(false, name, "", type); return; }
            export(name, type);
        }

        /** Kopija: podaci i sve slike računa u jednom ZIP-u. */
        @JavascriptInterface public void backup(String name) {
            try { Kopija.zip(Podaci.citaj(Main.this), getFilesDir(), exportFile()); }
            catch (IOException e) { saved(false, name, "", ""); return; }
            export(name, "application/zip");
        }

        /** Ishod stiže u otisak() u app.js. */
        @JavascriptInterface public void fingerprint(final String tekst, final boolean sifra) {
            if (Build.VERSION.SDK_INT < 28) { js("otisak('nema')"); return; }
            runOnUiThread(new Runnable() { @Override public void run() {
                try { Otisak.trazi(Main.this, tekst, sifra, new Otisak.Javi() { @Override public void ishod(String s) { js("otisak(" + JSONObject.quote(s) + ")"); } }); }
                catch (RuntimeException e) { js("otisak('nema')"); }
            } });
        }

        @JavascriptInterface public String autoState() { return AutoKopija.stanje(Main.this); }
        @JavascriptInterface public void autoNow() { autoKopija(true); }
        @JavascriptInterface public void autoSoon() { AutoKopija.uskoro(Main.this); }
        @JavascriptInterface public void autoOff() { AutoKopija.iskljuci(Main.this, null); }
        @JavascriptInterface public void autoPick() {
            start(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/zip").putExtra(Intent.EXTRA_TITLE, AutoKopija.IME)
                .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION), AUTO);
        }

        @JavascriptInterface public void photo(String id, boolean camera) {
            photoId = id;
            if (!camera) { start(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*"), GALLERY); return; }
            Slike.camera(Main.this).delete();
            Uri u = Slike.uri(Slike.CAMERA);
            Intent i = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, u)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            i.setClipData(ClipData.newRawUri("", u));
            start(i, SHOT);
        }

        /** Briše slike koje nijedan trošak ne koristi, ali tek 30 dana poslije nastanka. */
        @JavascriptInterface public void cleanPhotos(String used) {
            Set<String> keep = new HashSet<>(Arrays.asList(used.split(",")));
            File[] all = new File(getFilesDir(), Kopija.DIR).listFiles();
            if (all != null) for (File f : all)
                if (!keep.contains(f.getName().replace(".jpg", "")) && f.lastModified() < System.currentTimeMillis() - 30L * 86400000) f.delete();
        }

        /** "da", "ne" ili "zabranjeno" (uključeno, ali Android ne da obavještenja). */
        @JavascriptInterface public String reminders() {
            return !Podsjetnik.ukljucen(Main.this) ? "ne" : Podsjetnik.nm(Main.this).areNotificationsEnabled() ? "da" : "zabranjeno";
        }

        @JavascriptInterface public void setReminders(boolean on) {
            Podsjetnik.pref(Main.this).edit().putBoolean("ukljucen", on).commit();
            Podsjetnik.zakazi(Main.this);
            if (on) allowNotify();
        }

        /** „Danas se ne radi“ sa zvonceta u aplikaciji; isto kao na obavještenju. */
        @JavascriptInterface public boolean dayOff() { return Podsjetnik.neradi(Main.this); }
        @JavascriptInterface public void setDayOff() { Podsjetnik.preskoci(Main.this); }

        /** Obavještenje obrisano na zvoncetu skida se i s telefona. */
        @JavascriptInterface public void fuelIn(String l) { Podsjetnik.sipanja(Main.this, l); }
        @JavascriptInterface public void dismiss(String kljuc) { Podsjetnik.skloni(Main.this, kljuc); }

        /** Pita za obavještenja ako još nisu dozvoljena. */
        @JavascriptInterface public void allowNotify() { runOnUiThread(new Runnable() { @Override public void run() { traziDozvolu(); } }); }
        @JavascriptInterface public boolean fuelAlert(String naslov, String tekst, boolean novo) { return Podsjetnik.gorivo(Main.this, naslov, tekst, novo); }

        @JavascriptInterface public void testReminder() { Podsjetnik.obroci(Main.this, Podsjetnik.danas(Main.this)[0], false); }
        @JavascriptInterface public void notificationSettings() { startActivity(Podsjetnik.postavke(Main.this)); }
        @JavascriptInterface public void viber(String text) { startActivity(Podsjetnik.viber(Main.this, text)); }

        @JavascriptInterface public void viberTo(final String broj, final String tekst) {
            runOnUiThread(new Runnable() { @Override public void run() {
                getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("poruka", tekst));
                try { startActivity(Podsjetnik.viberBroj(broj, tekst)); } catch (RuntimeException e) { js("nemaVibera()"); }
            } });
        }

        /** Ishod stiže u imenik() u app.js. */
        @JavascriptInterface public void contacts() {
            if (checkSelfPermission("android.permission.READ_CONTACTS") == PackageManager.PERMISSION_GRANTED) citajImenik();
            else runOnUiThread(new Runnable() { @Override public void run() { requestPermissions(new String[] { "android.permission.READ_CONTACTS" }, IMENIK); } });
        }

        /** Otvara brojčanik s upisanim brojem; poziv kreće tek kad korisnik dodirne zelenu slušalicu. */
        @JavascriptInterface public void dial(String broj) {
            try { startActivity(new Intent(Intent.ACTION_DIAL, Uri.fromParts("tel", broj, null))); } catch (RuntimeException e) { js("nemaPoziva()"); }
        }

        @JavascriptInterface public void pick() {
            start(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), PICK);
        }

        /** Predmjer u Excelu; stranica ga čita sama (predmjer.js). */
        @JavascriptInterface public void pickExcel() {
            start(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), EXCEL);
        }

        @JavascriptInterface public void share(String uri, String type) {
            Uri u = Uri.parse(uri);
            Intent i = new Intent(Intent.ACTION_SEND).setType(type).putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            i.setClipData(ClipData.newRawUri("", u));
            startActivity(Intent.createChooser(i, null));
        }

        /** Otvara WhatsApp (obični ili Business) ili Viber s fajlom; kome ide, bira korisnik. false ako te aplikacije nema. */
        @JavascriptInterface public boolean shareTo(String kome, String uri, String type) {
            Uri u = Uri.parse(uri);
            Intent i = new Intent(Intent.ACTION_SEND).setType(type).putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            i.setClipData(ClipData.newRawUri("", u));
            for (String p : "viber".equals(kome) ? new String[] { Podsjetnik.VIBER } : new String[] { "com.whatsapp", "com.whatsapp.w4b" })
                for (String t : new String[] { type, "*/*" }) try { startActivity(new Intent(i).setType(t).setPackage(p)); return true; } catch (RuntimeException e) { /* nema je ili ne prima taj tip */ }
            return false;
        }

        /** Čestitka radniku mjeseca: slika i tekst u Viber ili WhatsApp; kome ide, bira korisnik. Viber uz sliku često ne uzme tekst, zato je i kopiran. */
        @JavascriptInterface public boolean sendPicture(String kome, String ime, String b64, final String tekst) {
            try (OutputStream o = new FileOutputStream(Slike.file(Main.this, ime))) { o.write(Base64.decode(b64, Base64.DEFAULT)); } catch (IOException e) { return false; }
            runOnUiThread(new Runnable() { @Override public void run() { getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("poruka", tekst)); } });
            Uri u = Slike.uri(ime);
            Intent i = new Intent(Intent.ACTION_SEND).setType("image/png").putExtra(Intent.EXTRA_STREAM, u).putExtra(Intent.EXTRA_TEXT, tekst).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            i.setClipData(ClipData.newRawUri("", u));
            for (String p : "viber".equals(kome) ? new String[] { Podsjetnik.VIBER } : new String[] { "com.whatsapp", "com.whatsapp.w4b" }) try { startActivity(new Intent(i).setPackage(p)); return true; } catch (RuntimeException e) { /* nema je */ }
            return false;
        }

        /** WhatsApp razgovor s jednim brojem (+387...) i upisanom porukom. false ako ga nema. */
        @JavascriptInterface public boolean whatsappTo(String broj, String tekst) {
            Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/" + broj.replaceAll("\\D", "") + "?text=" + Uri.encode(tekst)));
            for (String p : new String[] { "com.whatsapp", "com.whatsapp.w4b" }) try { startActivity(new Intent(i).setPackage(p)); return true; } catch (RuntimeException e) { /* nema je */ }
            return false;
        }

        /** Otvara WhatsApp s tekstom; kome ide, bira korisnik. false ako ga nema. */
        @JavascriptInterface public boolean whatsapp(String tekst) {
            Intent i = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, tekst);
            for (String p : new String[] { "com.whatsapp", "com.whatsapp.w4b" }) try { startActivity(new Intent(i).setPackage(p)); return true; } catch (RuntimeException e) { /* nema je */ }
            return false;
        }

        /** Otvara Viber s fajlom (spisak imena za aplikaciju gorivo/); ko ga dobija, bira korisnik. */
        @JavascriptInterface public void sendFile(String ime, String podaci) {
            try (OutputStream o = new FileOutputStream(Slike.spisak(Main.this))) { o.write(podaci.getBytes("UTF-8")); } catch (IOException e) { saved(false, ime, "", ""); return; }
            Uri u = Slike.uri(Slike.SPISAK);
            Intent i = new Intent(Intent.ACTION_SEND).setType("application/json").putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            i.setClipData(ClipData.newRawUri("", u));
            for (String t : new String[] { "application/json", "*/*" }) try { startActivity(new Intent(i).setType(t).setPackage(Podsjetnik.VIBER)); return; } catch (RuntimeException e) { /* Viber ne prima taj tip ili ga nema */ }
            startActivity(Intent.createChooser(i, null));
        }

        /* Veza s aplikacijom gorivo/ preko baze koju je korisnik sam napravio. Ishodi stižu u app.js: 200 = u redu, 0 = nema interneta, ostalo je greška. */

        @JavascriptInterface public void vezaProvjeri(final String unos, final String tajna) {
            Pozadina.RED.execute(new Runnable() { @Override public void run() {
                String[] r = Veza.provjeri(unos, tajna);
                js("vezaProvjera(" + JSONObject.quote(r[0]) + "," + JSONObject.quote(r[1]) + ")");
            } });
        }
        @JavascriptInterface public void vezaUzmi(String baza, String tajna, String poznato) { Pozadina.zakazi(Main.this); veza("vezaStiglo", baza, tajna, poznato); }
        @JavascriptInterface public void vezaObjavi(String baza, String tajna, String spisak) { veza("vezaObjavljeno", baza, tajna, spisak); }
        @JavascriptInterface public void vezaPrekini(String baza, String tajna, String poruka) { veza("vezaPrekinuta", baza, tajna, poruka); }

        private void veza(final String ishod, final String baza, final String tajna, final String x) {
            Pozadina.RED.execute(new Runnable() { @Override public void run() {
                Veza.Odgovor o = new Veza.Odgovor(-1, "");
                if (Veza.ispravna(baza)) try {
                    Veza v = new Veza(baza, tajna);
                    long t = System.currentTimeMillis();
                    o = ishod.equals("vezaStiglo") ? v.novo(new JSONObject(x)) : ishod.equals("vezaObjavljeno") ? v.objaviSpisak(x, t) : v.prekini(x, t);
                } catch (JSONException e) { /* ostaje -1 */ }
                js(ishod + "(" + (o.ok() ? 200 : o.kod) + "," + JSONObject.quote(o.tekst) + ")");
            } });
        }

        @JavascriptInterface public void kopiraj(final String t) {
            runOnUiThread(new Runnable() { @Override public void run() { getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("pravila", t)); } });
        }
        /** Stranica na kojoj korisnik pravi svoju bazu, u pretraživaču telefona. */
        @JavascriptInterface public void firebase() {
            try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://console.firebase.google.com/"))); } catch (RuntimeException e) { js("toast('Na telefonu nema pretraživača za internet.')"); }
        }

        @JavascriptInterface public boolean open(String uri, String type) {
            try {
                startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(Uri.parse(uri), type).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
                return true;
            } catch (RuntimeException e) { return false; }
        }
    }

    /** Kopija na pozadinskoj niti; odmah = zatražena dugmetom ili tek uključena. */
    private void autoKopija(final boolean odmah) {
        final android.content.Context c = getApplicationContext();
        new Thread(new Runnable() { @Override public void run() { if (AutoKopija.napravi(c, odmah)) js("self.autoGotovo&&autoGotovo(" + odmah + ")"); } }).start();
    }

    private void export(String name, String type) {
        if (Build.VERSION.SDK_INT < 29) {
            saveName = name; saveType = type;
            start(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type).putExtra(Intent.EXTRA_TITLE, name), SAVE);
            return;
        }
        Uri u = null;
        try {
            ContentValues v = new ContentValues();
            v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
            v.put(MediaStore.MediaColumns.MIME_TYPE, type);
            u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
            write(u);
            saved(true, name, u.toString(), type);
        } catch (IOException | RuntimeException e) {
            if (u != null) try { getContentResolver().delete(u, null, null); } catch (RuntimeException x) { /* nema šta da se briše */ }
            saved(false, name, "", type);
        }
    }

    private void write(Uri u) throws IOException {
        try (InputStream in = new FileInputStream(exportFile()); OutputStream o = getContentResolver().openOutputStream(u)) {
            if (o == null) throw new IOException("nema fajla");
            Kopija.copy(in, o);
        }
        exportFile().delete();
    }

    /** Smanjuje i ispravlja sliku na pozadinskoj niti, pa javlja stranici. */
    private void photoDone(final Uri picked) {
        final String id = photoId;
        new Thread(new Runnable() { @Override public void run() {
            boolean ok = false;
            try {
                if (picked != null) try (InputStream in = getContentResolver().openInputStream(picked); OutputStream o = new FileOutputStream(Slike.camera(Main.this))) { Kopija.copy(in, o); }
                Slike.shrink(Slike.camera(Main.this), Slike.file(Main.this, id + ".jpg"));
                ok = true;
            } catch (IOException | RuntimeException | OutOfMemoryError e) { /* javlja se ispod */ }
            Slike.camera(Main.this).delete();
            js("uslikano(" + JSONObject.quote(id) + "," + ok + ")");
        } }).start();
    }

    private void start(final Intent i, final int code) {
        runOnUiThread(new Runnable() { @Override public void run() {
            try { startActivityForResult(i, code); } catch (RuntimeException e) { if (code == SHOT || code == GALLERY) js("uslikano('',false)"); else saved(false, "fajl", "", ""); }
        } });
    }

    private void js(final String code) {
        runOnUiThread(new Runnable() { @Override public void run() { if (web == null) return; if (ready) web.evaluateJavascript(code, null); else queue.add(code); } });
    }

    /** Novo gorivo koje je preuzela Pozadina; gotovo = stranica ga je obradila. Poziva se na glavnoj niti. */
    void gorivo(String t, final Runnable gotovo) {
        String code = "self.vezaStiglo&&vezaStiglo(200," + JSONObject.quote(t) + ")";
        if (web == null || !ready) { js(code); gotovo.run(); return; }
        web.evaluateJavascript(code, new ValueCallback<String>() { @Override public void onReceiveValue(String v) { gotovo.run(); } });
    }

    private void saved(boolean ok, String name, String uri, String type) {
        js("sacuvano(" + ok + "," + JSONObject.quote(name) + "," + JSONObject.quote(uri) + "," + JSONObject.quote(type) + ")");
    }

    @Override protected void onActivityResult(int code, int result, Intent d) {
        final Uri u = result == RESULT_OK && d != null ? d.getData() : null;
        if (code == SAVE) {
            if (u == null) { saved(false, "", "", ""); return; }
            try { write(u); saved(true, saveName, u.toString(), saveType); }
            catch (IOException | RuntimeException e) { saved(false, "fajl", "", ""); }
        } else if (code == AUTO && u != null) {
            if (AutoKopija.ukljuci(this, u)) autoKopija(true); else js("self.autoOdbijeno&&autoOdbijeno()");
        } else if (code == PICK && u != null) {
            new Thread(new Runnable() { @Override public void run() {
                String t = "";
                try (InputStream in = getContentResolver().openInputStream(u)) { t = Kopija.read(in, getFilesDir()); }
                catch (IOException | RuntimeException e) { /* prazan tekst: app.js javlja grešku */ }
                js("ucitano(" + JSONObject.quote(t) + ")");
            } }).start();
        } else if (code == EXCEL && u != null) {
            new Thread(new Runnable() { @Override public void run() {
                String ime = "predmjer.xlsx", b = "";
                try (Cursor k = getContentResolver().query(u, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) { if (k != null && k.moveToFirst() && k.getString(0) != null) ime = k.getString(0); }
                catch (RuntimeException e) { /* bez imena */ }
                try (InputStream in = getContentResolver().openInputStream(u)) {
                    java.io.ByteArrayOutputStream o = new java.io.ByteArrayOutputStream(); byte[] d = new byte[1 << 16];
                    for (int n; in != null && (n = in.read(d)) > 0; ) { o.write(d, 0, n); if (o.size() > 20 << 20) throw new IOException("prevelik"); }
                    b = Base64.encodeToString(o.toByteArray(), Base64.NO_WRAP);
                } catch (IOException | RuntimeException e) { b = ""; /* prazno: info.js javlja grešku */ }
                js("stigaoExcel(" + JSONObject.quote(ime) + ",'" + b + "')");
            } }).start();
        } else if (code == SHOT && result == RESULT_OK) photoDone(null);
        else if (code == GALLERY && u != null) photoDone(u);
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("self.nazad?nazad():false", new ValueCallback<String>() {
            @Override public void onReceiveValue(String handled) { if (!"true".equals(handled)) moveTaskToBack(true); }
        });
    }

    @Override protected void onDestroy() { if (otvorena == this) otvorena = null; web.destroy(); web = null; super.onDestroy(); }
}
