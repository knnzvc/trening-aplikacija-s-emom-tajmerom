package app.metar;

import android.Manifest;
import android.app.Activity;
import android.content.*;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;

/** Prikazuje stranicu iz paketa (assets), otvara kameru i galeriju za njena polja za sliku i šalje gotovu sliku. Mjerenje uživo je u Uzivo.java. Stranica nema pristup internetu. */
public class Main extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    static final int KAMERA = 1, GALERIJA = 2;
    private WebView web;
    private ValueCallback<Uri[]> polje;
    private boolean spremna, snimljeno;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.setBackgroundColor(0xffffd21f);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setBlockNetworkLoads(true);
        web.getSettings().setTextZoom(100);
        web.addJavascriptInterface(new Bridge(), "Native");
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                String p = r.getUrl().getPath();
                if ("blob".equals(r.getUrl().getScheme()) || "data".equals(r.getUrl().getScheme())) return null;
                if (HOST.equals(r.getUrl().getHost()) && p != null) {
                    String f = p.length() < 2 ? "index.html" : p.substring(1);
                    try { return new WebResourceResponse(mime(f), "utf-8", Slika.KAMERA.equals(f) ? new FileInputStream(Slika.fajl(Main.this, f)) : getAssets().open(f)); } catch (IOException e) { /* nema takvog fajla */ }
                }
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0]));
            }
            @Override public void onPageFinished(WebView v, String url) { spremna = true; if (snimljeno) javiSnimljeno(); }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !HOST.equals(r.getUrl().getHost()); }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> odgovor, FileChooserParams p) {
                if (polje != null) polje.onReceiveValue(null);
                polje = odgovor;
                // Čim aplikacija navodi dozvolu za kameru (zbog mjerenja uživo), Android je traži i za slikanje kroz aplikaciju Kamera
                if (p.isCaptureEnabled() && checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) { requestPermissions(new String[] { Manifest.permission.CAMERA }, KAMERA); return true; }
                return otvori(p.isCaptureEnabled());
            }
        });
        setContentView(web);
        web.loadUrl("https://" + HOST + "/");
    }

    private boolean otvori(boolean kamera) {
        try {
            if (kamera) {
                Slika.fajl(this, Slika.KAMERA).delete();
                Uri u = Slika.uri(Slika.KAMERA);
                Intent i = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                i.setClipData(ClipData.newRawUri("", u));
                startActivityForResult(i, KAMERA);
            } else startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*"), GALERIJA);
            return true;
        } catch (RuntimeException e) {
            polje = null; // false znači da odgovora neće biti
            Toast.makeText(this, kamera ? "Kamera se ne može otvoriti." : "Galerija se ne može otvoriti.", Toast.LENGTH_LONG).show();
            return false;
        }
    }

    @Override public void onRequestPermissionsResult(int kod, String[] d, int[] r) {
        ValueCallback<Uri[]> p = polje;
        if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) { if (!otvori(true) && p != null) p.onReceiveValue(null); return; }
        polje = null;
        if (p != null) p.onReceiveValue(null);
        Toast.makeText(this, "Bez dozvole za kameru nema slikanja. Dozvola se uključuje u postavkama telefona.", Toast.LENGTH_LONG).show();
    }

    static String mime(String f) {
        return f.endsWith(".html") ? "text/html" : f.endsWith(".js") ? "text/javascript" : f.endsWith(".css") ? "text/css" : f.endsWith(".woff2") ? "font/woff2" : f.endsWith(".jpg") ? "image/jpeg" : "application/octet-stream";
    }

    @Override protected void onActivityResult(int code, int result, Intent d) {
        boolean slikano = code == KAMERA && result == RESULT_OK && Slika.fajl(this, Slika.KAMERA).length() > 0;
        ValueCallback<Uri[]> p = polje;
        polje = null;
        if (slikano) { // stranica sama uzima kamera.jpg; isto radi i kad je telefon u međuvremenu ugasio aplikaciju
            if (p != null) p.onReceiveValue(null);
            if (spremna) javiSnimljeno(); else snimljeno = true;
        } else if (p != null) p.onReceiveValue(code == GALERIJA && result == RESULT_OK && d != null && d.getData() != null ? new Uri[] { d.getData() } : null);
    }
    private void javiSnimljeno() { snimljeno = false; web.evaluateJavascript("snimljeno()", null); }

    /** Pozivi iz app.js; stižu na pozadinskoj niti. */
    class Bridge {
        /** Mjerenje uživo, bez kartice. */
        @JavascriptInterface public void uzivo(final boolean daljina) {
            runOnUiThread(new Runnable() { @Override public void run() { startActivity(new Intent(Main.this, Uzivo.class).putExtra("daljina", daljina)); } });
        }
        /** Slika s ucrtanim mjerama, JPEG u base64; kome ide, bira čovjek. */
        @JavascriptInterface public void podijeli(String slika) {
            String greska = null;
            try (OutputStream o = new FileOutputStream(Slika.fajl(Main.this, Slika.MJERE))) { o.write(Base64.decode(slika, Base64.DEFAULT)); } catch (IOException | RuntimeException e) { greska = "Slika nije spremljena. Provjeri ima li mjesta na telefonu."; }
            final String g = greska;
            runOnUiThread(new Runnable() { @Override public void run() {
                if (g != null) { Toast.makeText(Main.this, g, Toast.LENGTH_LONG).show(); return; }
                Slika.posalji(Main.this);
            } });
        }
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("self.nazad?nazad():false", new ValueCallback<String>() {
            @Override public void onReceiveValue(String handled) { if (!"true".equals(handled)) moveTaskToBack(true); }
        });
    }

    @Override protected void onDestroy() { web.destroy(); web = null; super.onDestroy(); }
}
