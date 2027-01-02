package app.pozadine.galerija;

import android.app.KeyguardManager;
import android.app.WallpaperColors;
import android.content.*;
import android.content.res.Configuration;
import android.graphics.*;
import android.os.*;
import android.service.wallpaper.WallpaperService;
import android.view.SurfaceHolder;

/** Za telefon je ovo živa pozadina; u stvari prikazuje slike koje bira Mjenjac. Crta samo kad se nešto promijeni. */
public class Pozadina extends WallpaperService {
    private static final long PRETAPANJE = 600;
    private final Handler glavna = new Handler(Looper.getMainLooper());
    private Mjenjac m;
    private boolean otkljucan = true;

    private final BroadcastReceiver prijem = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) {
            String a = String.valueOf(i.getAction());
            if (a.equals(Intent.ACTION_SCREEN_OFF)) { otkljucan = false; m.dogadjaj("ugasen"); }
            // bez zaključavanja ekrana telefon ne javlja USER_PRESENT, pa se računa paljenje
            else if (a.equals(Intent.ACTION_USER_PRESENT) || a.equals(Intent.ACTION_SCREEN_ON) && !zakljucan()) {
                if (!otkljucan) { otkljucan = true; m.dogadjaj("otkljucan"); }
            }
            else m.dogadjaj("provjera");
        }
    };

    private boolean zakljucan() { return getSystemService(KeyguardManager.class).isKeyguardLocked(); }

    @Override public void onCreate() {
        super.onCreate();
        m = Mjenjac.od(this);
        IntentFilter f = new IntentFilter();
        for (String a : new String[] { Intent.ACTION_SCREEN_OFF, Intent.ACTION_SCREEN_ON, Intent.ACTION_USER_PRESENT, Intent.ACTION_POWER_CONNECTED, Intent.ACTION_POWER_DISCONNECTED,
            Intent.ACTION_BATTERY_LOW, Intent.ACTION_BATTERY_OKAY, Intent.ACTION_TIME_CHANGED, Intent.ACTION_TIMEZONE_CHANGED }) f.addAction(a);
        registerReceiver(prijem, f);
    }
    @Override public void onDestroy() { unregisterReceiver(prijem); super.onDestroy(); }
    @Override public void onConfigurationChanged(Configuration c) { super.onConfigurationChanged(c); m.dogadjaj("provjera"); }
    @Override public Engine onCreateEngine() { return new Motor(); }

    private class Motor extends Engine implements Mjenjac.Gledalac {
        private Bitmap sada, prije;
        private long pocetak, dodir;
        private int w, h, red;
        private float pomak = .5f;
        private boolean vidi, prazno, povrsina;
        private final Paint boja = new Paint(Paint.FILTER_BITMAP_FLAG);
        private final Runnable crtanje = this::crtaj;
        private final Runnable minuta = new Runnable() {
            @Override public void run() { m.dogadjaj("provjera"); otkucaj(); }
        };

        private void otkucaj() {
            glavna.removeCallbacks(minuta);
            if (vidi) glavna.postDelayed(minuta, 60200 - System.currentTimeMillis() % 60000);
        }

        @Override public void onCreate(SurfaceHolder s) {
            super.onCreate(s);
            setOffsetNotificationsEnabled(true);
            m.gledaoci.add(this);
        }
        @Override public void onDestroy() {
            m.gledaoci.remove(this);
            glavna.removeCallbacks(minuta);
            glavna.removeCallbacks(crtanje);
            super.onDestroy();
        }
        @Override public void onSurfaceChanged(SurfaceHolder s, int f, int sir, int vis) {
            povrsina = true;
            boolean isto = sir == w && vis == h;
            w = sir; h = vis;
            crtaj();
            if (!isto || sada == null) promjena(false);
        }
        @Override public void onSurfaceDestroyed(SurfaceHolder s) { povrsina = false; glavna.removeCallbacks(crtanje); super.onSurfaceDestroyed(s); }
        @Override public void onSurfaceRedrawNeeded(SurfaceHolder s) { crtaj(); }

        @Override public void onVisibilityChanged(boolean v) {
            vidi = v;
            otkucaj();
            if (!v) return;
            crtaj();
            m.dogadjaj(isPreview() || zakljucan() ? "provjera" : "pocetni");
        }

        @Override public void onOffsetsChanged(float x, float y, float kx, float ky, int px, int py) {
            if (isPreview() || x == pomak) return;
            pomak = x;
            if (m.cfg().optBoolean("parallax")) { glavna.removeCallbacks(crtanje); glavna.post(crtanje); }
        }

        /** Početni ekran javlja dodir na prazno mjesto. */
        @Override public Bundle onCommand(String a, int x, int y, int z, Bundle b, boolean r) {
            if ("android.wallpaper.tap".equals(a) && !isPreview()) {
                long t = SystemClock.uptimeMillis();
                if (t - dodir < 500) { dodir = 0; m.dogadjaj("dodir"); } else dodir = t;
            }
            return super.onCommand(a, x, y, z, b, r);
        }

        /** Javlja Mjenjac, na glavnoj niti. */
        @Override public void promjena(boolean pretopi) {
            if (w == 0 || h == 0) return;
            final int broj = ++red, sir = w, vis = h;
            m.radnik.post(() -> {
                if (broj != red) return; // u međuvremenu je stigla novija
                long id = m.trenutna();
                Bitmap b = id < 0 ? null : Kadar.napravi(Pozadina.this, id, sir, vis, m.cfg());
                if (id >= 0 && b == null && !Galerija.dozvola(Pozadina.this).equals("ne")) { m.neispravna(id); return; }
                glavna.post(() -> {
                    if (broj != red) return;
                    prije = pretopi && vidi && m.cfg().optBoolean("fade", true) ? sada : null;
                    sada = b;
                    prazno = b == null;
                    pocetak = SystemClock.uptimeMillis();
                    crtaj();
                    if (m.cfg().optBoolean("colors")) notifyColorsChanged();
                });
            });
        }

        @Override public WallpaperColors onComputeColors() { return sada != null && m.cfg().optBoolean("colors") ? WallpaperColors.fromBitmap(sada) : null; }

        private void crtaj() {
            glavna.removeCallbacks(crtanje);
            if (!povrsina) return;
            SurfaceHolder s = getSurfaceHolder();
            Canvas k = null;
            try {
                k = s.lockHardwareCanvas();
                if (k == null) return;
                float dio = prije == null ? 1 : Math.min(1, (SystemClock.uptimeMillis() - pocetak) / (float) PRETAPANJE);
                k.drawColor(0xff0e1514);
                if (prazno) poruka(k);
                if (dio < 1) slika(k, prije, 255);
                if (sada != null) slika(k, sada, Math.round(255 * dio));
                if (dio < 1) glavna.postDelayed(crtanje, 12); else prije = null;
            } catch (RuntimeException e) { /* površina je upravo nestala */ }
            finally { if (k != null) try { s.unlockCanvasAndPost(k); } catch (RuntimeException e) { /* isto */ } }
        }
        private void slika(Canvas k, Bitmap b, int providnost) {
            boja.setAlpha(providnost);
            float skala = k.getHeight() / (float) b.getHeight(), visak = b.getWidth() * skala - k.getWidth();
            k.save();
            k.translate(visak > 1 ? -visak * pomak : -visak / 2, 0);
            k.scale(skala, skala);
            k.drawBitmap(b, 0, 0, boja);
            k.restore();
        }
        private void poruka(Canvas k) {
            Paint t = new Paint(Paint.ANTI_ALIAS_FLAG);
            t.setColor(0xffdfe9e6);
            t.setTextAlign(Paint.Align.CENTER);
            t.setTextSize(k.getWidth() / 20f);
            k.drawText("Otvori aplikaciju Pozadine", k.getWidth() / 2f, k.getHeight() / 2f, t);
            k.drawText("i izaberi folder sa slikama", k.getWidth() / 2f, k.getHeight() / 2f + t.getTextSize() * 1.5f, t);
        }
    }
}
