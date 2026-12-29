package app.gradiliste.sati;

import android.app.job.*;
import android.content.*;
import android.net.Uri;
import java.io.*;
import java.util.*;
import org.json.*;

/**
 * Dnevna kopija u fajl koji je korisnik jednom izabrao (Google Drive). Fajl na internet šalje aplikacija Drive, a ne ova.
 * Pravi se minut poslije unosa troška ili sati, a za ostale izmjene poslije 18:00, a propuštena čim telefon dozvoli ili kad se aplikacija otvori.
 */
public class AutoKopija extends JobService {
    static final String DRIVE = "com.google.android.apps.docs.storage", IME = "Gradiliste-automatska-kopija.zip";
    static final int POSAO = 1, USKORO = 2, SAT = 18;
    static final long DAN = 86400000L;
    private static final Object BRAVA = new Object();

    /* ---- Računanje, bez Androida ---- */

    /** ceka = otkad postoje izmjene kojih nema u kopiji (0 = nema ih); zadnja = kad je kopija uspjela. */
    static boolean treba(Calendar sad, long ceka, long zadnja) {
        if (ceka == 0) return false;
        Calendar g = (Calendar) sad.clone();
        g.set(Calendar.HOUR_OF_DAY, SAT); g.set(Calendar.MINUTE, 0); g.set(Calendar.SECOND, 0); g.set(Calendar.MILLISECOND, 0);
        if (g.after(sad)) g.add(Calendar.DAY_OF_MONTH, -1);
        return zadnja < g.getTimeInMillis();
    }

    /** Izmjene već tri dana nisu sačuvane na Driveu. */
    static boolean kasni(long sad, long ceka) { return ceka > 0 && sad - ceka > 3 * DAN; }

    /** Prazni ili oštećeni podaci ne smiju zamijeniti dobru kopiju. */
    static boolean ispravni(String podaci) {
        try { return new JSONObject(podaci).getJSONArray("radnici").length() > 0; } catch (JSONException e) { return false; }
    }

    /* ---- Android ---- */

    static SharedPreferences pref(Context c) { return c.getSharedPreferences("autokopija", MODE_PRIVATE); }
    static boolean ukljucena(Context c) { return !pref(c).getString("uri", "").isEmpty(); }
    static boolean kasni(Context c) { return ukljucena(c) && kasni(System.currentTimeMillis(), pref(c).getLong("ceka", 0)); }

    static void izmijenjeno(Context c) {
        if (ukljucena(c) && pref(c).getLong("ceka", 0) == 0) pref(c).edit().putLong("ceka", System.currentTimeMillis()).apply();
    }

    /** Dozvola važi i poslije gašenja telefona; false ako je druga aplikacija ne daje. */
    static boolean ukljuci(Context c, Uri u) {
        try { c.getContentResolver().takePersistableUriPermission(u, Intent.FLAG_GRANT_WRITE_URI_PERMISSION); }
        catch (SecurityException e) { return false; }
        iskljuci(c, u);
        pref(c).edit().putString("uri", u.toString()).putLong("ceka", System.currentTimeMillis()).commit();
        zakazi(c);
        return true;
    }

    static void iskljuci(Context c, Uri osim) {
        String stari = pref(c).getString("uri", "");
        if (!stari.isEmpty() && !stari.equals(String.valueOf(osim)))
            try { c.getContentResolver().releasePersistableUriPermission(Uri.parse(stari), Intent.FLAG_GRANT_WRITE_URI_PERMISSION); } catch (SecurityException e) { /* već je nema */ }
        pref(c).edit().clear().commit();
        c.getSystemService(JobScheduler.class).cancel(POSAO);
        c.getSystemService(JobScheduler.class).cancel(USKORO);
    }

    /** Kopija minut poslije zadnjeg unosa: novi unos pomjera posao, pa se za više upisa zaredom pravi jedna. Radi i kad se aplikacija zatvori; bez interneta čeka mrežu. */
    static void uskoro(Context c) {
        if (!ukljucena(c)) return;
        try {
            c.getSystemService(JobScheduler.class).schedule(new JobInfo.Builder(USKORO, new ComponentName(c, AutoKopija.class)).setMinimumLatency(60000).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true).build());
        } catch (RuntimeException e) { /* ostaje kopija poslije 18:00 */ }
    }

    static void zakazi(Context c) {
        JobScheduler js = c.getSystemService(JobScheduler.class);
        if (!ukljucena(c) || js.getPendingJob(POSAO) != null) return;
        js.schedule(new JobInfo.Builder(POSAO, new ComponentName(c, AutoKopija.class)).setPeriodic(2 * 3600000L).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true).build());
    }

    /** Pravi kopiju ako je vrijeme za nju, ili odmah kad je odmah = true. Vraća da li je nešto rađeno. */
    static boolean napravi(Context c, boolean odmah) {
        synchronized (BRAVA) {
            SharedPreferences p = pref(c);
            String uri = p.getString("uri", "");
            if (uri.isEmpty() || !(odmah || treba(Calendar.getInstance(), p.getLong("ceka", 0), p.getLong("zadnja", 0)))) return false;
            long pocetak = System.currentTimeMillis();
            File f = new File(c.getCacheDir(), "autokopija");
            String greska = "";
            try {
                String podaci = Podaci.citaj(c);
                if (!ispravni(podaci)) throw new FileNotFoundException();
                Kopija.zip(podaci, c.getFilesDir(), f);
            } catch (IOException e) { greska = "podaci"; }
            if (greska.isEmpty()) try (InputStream in = new FileInputStream(f); OutputStream o = c.getContentResolver().openOutputStream(Uri.parse(uri), "wt")) {
                if (o == null) throw new IOException("nema fajla");
                Kopija.copy(in, o);
            } catch (SecurityException | FileNotFoundException e) { greska = "fajl"; }
            catch (IOException | RuntimeException e) { greska = "slanje"; }
            f.delete();
            if (!uri.equals(p.getString("uri", ""))) return true; // u međuvremenu isključena ili promijenjena
            SharedPreferences.Editor e = p.edit().putString("greska", greska);
            if (greska.isEmpty()) e.putLong("zadnja", pocetak).putLong("ceka", new File(c.getFilesDir(), Kopija.DATA).lastModified() > pocetak ? pocetak : 0);
            e.commit();
            return true;
        }
    }

    static String stanje(Context c) {
        SharedPreferences p = pref(c);
        String u = p.getString("uri", "");
        try {
            return new JSONObject().put("ima", !u.isEmpty()).put("drive", !u.isEmpty() && DRIVE.equals(Uri.parse(u).getAuthority()))
                .put("zadnja", p.getLong("zadnja", 0)).put("greska", p.getString("greska", "")).put("kasni", kasni(c)).toString();
        } catch (JSONException e) { return "{}"; }
    }

    @Override public boolean onStartJob(final JobParameters j) {
        new Thread(new Runnable() { @Override public void run() {
            boolean odmah = j.getJobId() == USKORO && pref(AutoKopija.this).getLong("ceka", 0) != 0;
            boolean radjeno = napravi(AutoKopija.this, odmah);
            jobFinished(j, odmah && radjeno && "slanje".equals(pref(AutoKopija.this).getString("greska", "")));
        } }).start();
        return true;
    }
    @Override public boolean onStopJob(JobParameters j) { return false; }
}
