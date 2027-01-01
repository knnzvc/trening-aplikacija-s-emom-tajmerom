package app.gradiliste.sati;

import android.app.*;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.location.*;
import android.os.*;
import java.util.Map;
import org.json.*;

/** Mjeri dnevnu kilometražu dok je uključeno u aplikaciji i dok je na telefonu uključena lokacija. Podaci ostaju na telefonu. */
public class Voznja extends Service implements LocationListener {
    private static final String KANAL = "voznja";
    private static final int ID = 40;
    private static Kilometri k;
    private static Voznja radi;
    private final Handler h = new Handler(Looper.getMainLooper());
    private LocationManager lm;
    private boolean brzo;
    private double mLat, mLon;
    private long mirno, snimljeno;

    private static SharedPreferences pref(Context c) { return c.getSharedPreferences("voznja", MODE_PRIVATE); }
    private static synchronized Kilometri km(Context c) { if (k == null) k = Kilometri.citaj(pref(c).getString("km", "")); return k; }
    private static void snimi(Context c) { synchronized (Voznja.class) { pref(c).edit().putString("km", km(c).pisi()).apply(); } }
    static boolean ukljuceno(Context c) { return pref(c).getBoolean("da", false); }
    static boolean dozvola(Context c) { return c.checkSelfPermission("android.permission.ACCESS_FINE_LOCATION") == PackageManager.PERMISSION_GRANTED; }
    static boolean uvijek(Context c) { return Build.VERSION.SDK_INT < 29 || c.checkSelfPermission("android.permission.ACCESS_BACKGROUND_LOCATION") == PackageManager.PERMISSION_GRANTED; }
    static boolean lokacija(Context c) { try { return c.getSystemService(LocationManager.class).isProviderEnabled(LocationManager.GPS_PROVIDER); } catch (RuntimeException e) { return false; } }

    static void ugasen(Context c) { Auto.ugasen(c); }
    static void ukljuci(Context c, boolean da) {
        if (da && !ukljuceno(c)) synchronized (Voznja.class) { // do sada danas nije mjereno
            java.util.Calendar x = java.util.Calendar.getInstance();
            x.set(java.util.Calendar.HOUR_OF_DAY, 0); x.set(java.util.Calendar.MINUTE, 0); x.set(java.util.Calendar.SECOND, 0);
            Kilometri n = km(c); n.ima = false; n.ziv = Math.max(n.ziv, x.getTimeInMillis()); snimi(c);
        }
        pref(c).edit().putBoolean("da", da).apply();
        if (da) kreni(c); else { c.stopService(new Intent(c, Voznja.class)); Auto.skloni(c); }
    }

    static void stani(Context c) { if (radi != null) c.stopService(new Intent(c, Voznja.class)); }

    /** Android iz pozadine ovo nekad ne dozvoli; tada kreće kad se aplikacija sljedeći put otvori. */
    static void kreni(Context c) {
        if (radi != null || !ukljuceno(c) || !dozvola(c) || Podsjetnik.odmor(c)) return;
        try { c.startForegroundService(new Intent(c, Voznja.class)); } catch (RuntimeException e) { /* drugi put */ }
    }

    /** {ukljuceno, dozvola, uvijek, lokacija, radi, dani: {dan: {km, rupa}}}; prekid koji još traje je uračunat. */
    static String stanje(Context c) {
        try {
            JSONObject o = new JSONObject().put("ukljuceno", ukljuceno(c)).put("dozvola", dozvola(c)).put("uvijek", uvijek(c)).put("lokacija", lokacija(c)).put("radi", radi != null).put("bluetooth", Auto.dozvola(c)).put("uredjaji", Auto.uredjaji(c)).put("auto", Auto.izabran(c)), d = new JSONObject();
            synchronized (Voznja.class) {
                Kilometri x = km(c);
                for (Map.Entry<String, Kilometri.Dan> e : x.dani.entrySet()) d.put(e.getKey(), new JSONObject().put("km", Math.round(e.getValue().m / 100) / 10.0).put("rupa", e.getValue().rupa));
                long sad = System.currentTimeMillis();
                if (x.ziv > 0 && sad - x.ziv > Kilometri.PREKID) for (Map.Entry<String, Integer> e : Kilometri.prekid(x.ziv, sad).entrySet()) {
                    JSONObject q = d.optJSONObject(e.getKey());
                    if (q == null) d.put(e.getKey(), q = new JSONObject().put("km", 0).put("rupa", 0));
                    q.put("rupa", q.getInt("rupa") + e.getValue());
                }
            }
            return o.put("dani", d).toString();
        } catch (JSONException e) { return "{}"; }
    }

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public int onStartCommand(Intent i, int flags, int id) {
        try {
            NotificationManager nm = getSystemService(NotificationManager.class);
            nm.createNotificationChannel(new NotificationChannel(KANAL, "Mjerenje kilometraže", NotificationManager.IMPORTANCE_LOW));
            startForeground(ID, new Notification.Builder(this, KANAL).setSmallIcon(R.drawable.znak).setColor(0xff1a3e62).setContentTitle("Mjeri kilometražu").setContentText("Isključuje se u aplikaciji, na „Moja kilometraža“.").setOngoing(true)
                .setContentIntent(PendingIntent.getActivity(this, ID, new Intent(this, Main.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE)).build());
            if (!ukljuceno(this) || !dozvola(this) || Podsjetnik.odmor(this)) { stopSelf(); return START_NOT_STICKY; }
            if (radi == null) { radi = this; lm = getSystemService(LocationManager.class); trazi(true); h.post(otkucaj); }
            return START_STICKY;
        } catch (RuntimeException e) { radi = null; stopSelf(); return START_NOT_STICKY; } // dozvola oduzeta ili Android ne da iz pozadine
    }

    @Override public void onDestroy() {
        h.removeCallbacksAndMessages(null);
        if (lm != null) lm.removeUpdates(this);
        if (radi == this) { ziv(); radi = null; snimi(this); }
        super.onDestroy();
    }

    /** U vožnji svakih 5 sekundi, a kad auto stoji svaki minut, da se čuva baterija. */
    private void trazi(boolean b) {
        brzo = b; mirno = SystemClock.elapsedRealtime();
        lm.removeUpdates(this);
        lm.requestLocationUpdates(LocationManager.GPS_PROVIDER, b ? 5000 : 60000, 0, this, Looper.getMainLooper());
    }

    /** Mjerenje je potpuno i kad je lokacija ugašena, ako se zna da telefon nije spojen na auto. */
    private void ziv() { if (lokacija(this) || Auto.parkiran(this)) synchronized (Voznja.class) { km(this).radi(System.currentTimeMillis()); } }
    static void otkucaj(Context c) { if (radi != null) radi.ziv(); }
    private final Runnable otkucaj = new Runnable() { @Override public void run() {
        ziv(); snimi(Voznja.this);
        if (brzo && SystemClock.elapsedRealtime() - mirno > 5 * 60000L) trazi(false);
        h.postDelayed(this, 60000);
    } };

    @Override public void onLocationChanged(Location l) {
        double b = l.hasSpeed() ? l.getSpeed() : -1, tacnost = l.hasAccuracy() ? l.getAccuracy() : 50;
        synchronized (Voznja.class) { km(this).tacka(l.getLatitude(), l.getLongitude(), tacnost, b, System.currentTimeMillis()); km(this).radi(System.currentTimeMillis()); }
        if (b > 3 || Kilometri.razmak(mLat, mLon, l.getLatitude(), l.getLongitude()) > Math.max(80, tacnost)) {
            mLat = l.getLatitude(); mLon = l.getLongitude(); mirno = SystemClock.elapsedRealtime();
            if (!brzo) trazi(true);
        }
        if (SystemClock.elapsedRealtime() - snimljeno > 15000) { snimljeno = SystemClock.elapsedRealtime(); snimi(this); }
    }
    @Override public void onProviderDisabled(String p) { snimi(this); }
    @Override public void onProviderEnabled(String p) { Auto.skloni(this); synchronized (Voznja.class) { km(this).radi(System.currentTimeMillis()); } if (lm != null) trazi(true); }
    @Override public void onStatusChanged(String p, int s, Bundle b) { }
}
