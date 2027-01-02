package app.pozadine.galerija;

import android.app.Activity;
import android.app.WallpaperInfo;
import android.app.WallpaperManager;
import android.content.*;
import android.graphics.*;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import android.util.Size;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import org.json.*;

/** Podešavanja. Prikazuje stranicu iz paketa (assets); aplikacija nema pristup internetu. */
public class Main extends Activity implements Mjenjac.Gledalac {
    private static final String HOST = "appassets.androidplatform.net";
    private WebView web;
    private Mjenjac m;
    private boolean spremna, trazena;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        m = Mjenjac.od(this);
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.podloga));
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setBlockNetworkLoads(true);
        web.addJavascriptInterface(new Most(), "Native");
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                String s = r.getUrl().getPath();
                if (HOST.equals(r.getUrl().getHost()) && s != null) try {
                    if (s.startsWith("/mala/")) return jpeg(mala(Long.parseLong(s.substring(6))));
                    if (s.startsWith("/trenutna")) return jpeg(pregled());
                    String f = s.length() < 2 ? "index.html" : s.substring(1);
                    return new WebResourceResponse(f.endsWith(".js") ? "text/javascript" : "text/html", "utf-8", getAssets().open(f));
                } catch (IOException | RuntimeException e) { /* nema je */ }
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0]));
            }
            @Override public void onPageFinished(WebView v, String url) { spremna = true; }
            /** Ekran s podešavanjima je pao ili mu je telefon uzeo memoriju. Bez ovoga bi pala i pozadina, jer je u istom procesu. */
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { spremna = false; finish(); return true; }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
        });
        setContentView(web);
        m.gledaoci.add(this);
        web.loadUrl("https://" + HOST + "/");
    }
    @Override protected void onDestroy() { m.gledaoci.remove(this); web.destroy(); super.onDestroy(); }
    @Override protected void onResume() { super.onResume(); js("osvjezi(true)"); }
    @Override public void promjena(boolean pretopi) { js("osvjezi()"); }
    @Override public void onBackPressed() {
        if (!spremna) { super.onBackPressed(); return; }
        web.evaluateJavascript("nazad()", v -> { if (!"true".equals(v)) finish(); });
    }
    private void js(String k) { if (spremna) web.evaluateJavascript(k, null); }

    private static WebResourceResponse jpeg(Bitmap b) throws IOException {
        if (b == null) throw new IOException();
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        b.compress(Bitmap.CompressFormat.JPEG, 85, o);
        return new WebResourceResponse("image/jpeg", null, new ByteArrayInputStream(o.toByteArray()));
    }
    private Bitmap mala(long id) throws IOException {
        if (Build.VERSION.SDK_INT >= 29) return getContentResolver().loadThumbnail(Galerija.uri(id), new Size(320, 320), null);
        return ImageDecoder.decodeBitmap(ImageDecoder.createSource(getContentResolver(), Galerija.uri(id)), (d, i, s) -> {
            d.setTargetSampleSize(Math.max(1, Math.min(i.getSize().getWidth(), i.getSize().getHeight()) / 320));
            d.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
        });
    }
    private Bitmap pregled() {
        Point e = ekran();
        return m.trenutna() < 0 ? null : Kadar.napravi(this, m.trenutna(), 540, 540 * e.y / e.x, m.cfg());
    }
    private Point ekran() {
        Point e = new Point();
        getWindowManager().getDefaultDisplay().getRealSize(e);
        return e.x > e.y ? new Point(e.y, e.x) : e;
    }

    private boolean aktivna() {
        WallpaperInfo i = WallpaperManager.getInstance(this).getWallpaperInfo();
        return i != null && getPackageName().equals(i.getPackageName());
    }

    @Override public void onRequestPermissionsResult(int broj, String[] d, int[] r) {
        // drugo odbijanje Android pamti i više ne pita, pa ostaje samo stranica s podešavanjima
        if (Galerija.dozvola(this).equals("ne") && trazena && d.length > 0 && !shouldShowRequestPermissionRationale(d[0])) podesavanja();
        trazena = true;
        m.osvjezi();
        js("osvjezi(true)");
    }
    private void podesavanja() {
        Toast.makeText(this, "Uključi dozvolu za slike: Dozvole, pa Slike", Toast.LENGTH_LONG).show();
        startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getPackageName(), null)));
    }

    private class Most {
        @JavascriptInterface public String stanje() throws JSONException {
            Point e = ekran();
            return new JSONObject().put("cfg", m.cfg()).put("access", Galerija.dozvola(Main.this)).put("active", aktivna()).put("current", m.trenutna())
                .put("pinned", m.zadrzana()).put("removed", m.brojIzbacenih()).put("prev", m.imaPrethodnu()).put("rule", m.grupa()).put("ratio", (double) e.x / e.y).toString();
        }
        /** Galerija može imati hiljade slika, pa odgovor stiže kasnije u stigliFolderi(). */
        @JavascriptInterface public void folderi() {
            m.radnik.post(() -> {
                String s = "[]";
                try { s = Galerija.folderi(Main.this).toString(); } catch (JSONException | RuntimeException e) { /* prazno */ }
                final String t = s;
                runOnUiThread(() -> js("stigliFolderi(" + t + ")"));
            });
        }
        @JavascriptInterface public void sacuvaj(String s) { m.sacuvaj(s); }
        @JavascriptInterface public void sljedeca() { m.sljedeca(); }
        @JavascriptInterface public void prethodna() { m.prethodna(); }
        @JavascriptInterface public void zadrzi(boolean da) { m.zadrzi(da); }
        @JavascriptInterface public void izbaci() { m.izbaci(); }
        @JavascriptInterface public void vratiIzbacene() { m.vratiIzbacene(); }
        @JavascriptInterface public void dozvola() {
            runOnUiThread(() -> {
                trazena |= shouldShowRequestPermissionRationale(Build.VERSION.SDK_INT >= 33 ? "android.permission.READ_MEDIA_IMAGES" : "android.permission.READ_EXTERNAL_STORAGE");
                if (Build.VERSION.SDK_INT >= 34) requestPermissions(new String[] { "android.permission.READ_MEDIA_IMAGES", "android.permission.READ_MEDIA_VISUAL_USER_SELECTED" }, 1);
                else requestPermissions(new String[] { Build.VERSION.SDK_INT >= 33 ? "android.permission.READ_MEDIA_IMAGES" : "android.permission.READ_EXTERNAL_STORAGE" }, 1);
            });
        }
        @JavascriptInterface public void postavi() {
            runOnUiThread(() -> {
                try {
                    startActivity(new Intent(WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER).putExtra(WallpaperManager.EXTRA_LIVE_WALLPAPER_COMPONENT, new ComponentName(Main.this, Pozadina.class)));
                } catch (ActivityNotFoundException | SecurityException e) {
                    try { startActivity(new Intent(WallpaperManager.ACTION_LIVE_WALLPAPER_CHOOSER)); }
                    catch (ActivityNotFoundException | SecurityException x) { Toast.makeText(Main.this, "Izaberi „Pozadine“ u podešavanjima telefona, među živim pozadinama", Toast.LENGTH_LONG).show(); }
                }
            });
        }
        @JavascriptInterface public void otvori() {
            runOnUiThread(() -> {
                try { startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(Galerija.uri(m.trenutna()), "image/*").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)); }
                catch (ActivityNotFoundException | SecurityException e) { Toast.makeText(Main.this, "Nema aplikacije koja otvara slike", Toast.LENGTH_SHORT).show(); }
            });
        }
    }
}
