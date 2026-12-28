package app.gradiliste.gorivo;

import android.app.job.*;
import android.content.*;
import android.util.AtomicFile;
import app.gradiliste.veza.Veza;
import java.io.*;
import java.util.concurrent.*;
import org.json.*;

/**
 * Šalje upise u bazu iz koje ih čita Gradilište. U svakom slanju je sve od prvog dana prošlog mjeseca, pa u fajlu čeka samo zadnje.
 * Pokuša se odmah, a ako nema interneta, Android pokrene ovaj posao čim ga opet bude, i kad je aplikacija zatvorena.
 */
public class Slanje extends JobService {
    /** Sve što ide na internet, jedno po jedno. */
    static final ExecutorService RED = Executors.newSingleThreadExecutor();
    /** Otvorena stranica, da odmah pokaže da je poslano; null kad aplikacija nije otvorena. */
    static volatile Main stranica;

    static SharedPreferences pref(Context c) { return c.getSharedPreferences("veza", MODE_PRIVATE); }
    static boolean povezan(Context c) { return !pref(c).getString("url", "").isEmpty(); }
    static Veza veza(Context c) { return povezan(c) ? new Veza(pref(c).getString("url", ""), pref(c).getString("tajna", "")) : null; }
    private static AtomicFile fajl(Context c) { return new AtomicFile(new File(c.getFilesDir(), "slanje.json")); }

    /** Prazna adresa prekida vezu. Nova veza počinje bez onoga što je čekalo za staru. */
    static synchronized void postavi(Context c, String url, String tajna) {
        SharedPreferences p = pref(c);
        if (url.equals(p.getString("url", "")) && tajna.equals(p.getString("tajna", ""))) return;
        fajl(c).delete();
        p.edit().clear().putString("url", Veza.ispravna(url) ? url : "").putString("tajna", tajna).commit();
    }

    static synchronized boolean stavi(Context c, String uredjaj, long t, String tekst) {
        AtomicFile f = fajl(c);
        FileOutputStream o = null;
        try { o = f.startWrite(); o.write(new JSONObject().put("uredjaj", uredjaj).put("t", t).put("tekst", tekst).toString().getBytes("UTF-8")); f.finishWrite(o); }
        catch (IOException | JSONException e) { if (o != null) f.failWrite(o); return false; }
        c.getSystemService(JobScheduler.class).schedule(new JobInfo.Builder(1, new ComponentName(c, Slanje.class)).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
            .setMinimumLatency(60000).setPersisted(true).setBackoffCriteria(60000, JobInfo.BACKOFF_POLICY_LINEAR).build());
        return true;
    }

    private static synchronized JSONObject ceka(Context c) {
        try { return new JSONObject(new String(fajl(c).readFully(), "UTF-8")); } catch (IOException | JSONException e) { return null; }
    }

    private static synchronized void primljeno(Context c, long t) {
        pref(c).edit().putLong("primljeno", t).commit();
        JSONObject x = ceka(c);
        if (x == null || x.optLong("t") > t) return;
        fajl(c).delete();
        Podsjetnik.stanje(c, 0);
    }

    /** Šalje dok ima šta; vraća false ako treba pokušati ponovo. */
    static boolean posalji(Context c) {
        for (JSONObject x; (x = ceka(c)) != null; ) {
            Veza v = veza(c);
            if (v == null) return true;
            long t = x.optLong("t");
            Veza.Odgovor o = v.posalji(x.optString("uredjaj"), t, x.optString("tekst"));
            if (o.ok()) primljeno(c, t);
            Main m = stranica;
            if (m != null) m.js("self.vezaPoslano&&vezaPoslano(" + (o.ok() ? 200 : o.kod) + "," + t + ")");
            if (!o.ok()) return false;
        }
        return true;
    }

    @Override public boolean onStartJob(final JobParameters p) {
        final Context c = getApplicationContext();
        RED.execute(new Runnable() { @Override public void run() { jobFinished(p, !posalji(c)); } });
        return true;
    }
    @Override public boolean onStopJob(JobParameters p) { return true; }
}
