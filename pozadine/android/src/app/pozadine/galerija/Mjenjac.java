package app.pozadine.galerija;

import android.content.*;
import android.content.res.Configuration;
import android.os.*;
import java.util.*;
import java.util.concurrent.CopyOnWriteArraySet;
import org.json.*;

/**
 * Odlučuje kad se slika mijenja i koja je sljedeća. Jedan za cijelu aplikaciju; sav posao ide na niti "slike".
 *
 * Podešavanja (cfg): albums [id foldera], order random|new|old|name, upright (bez položenih slika),
 * unlock (svako n-to otključavanje, 0 = ne), off (gašenje ekrana), home (povratak na početni ekran), tap (dvostruki dodir),
 * every (minuta, 0 = ne, -1 = jednom dnevno), fit fill|auto|whole, parallax, blur, dim, fade, colors,
 * rules [{id, name, on, albums, from, to, days, months, power, theme}] - vidi Uslovi; prvo koje važi pobjeđuje.
 */
final class Mjenjac {
    interface Gledalac { void promjena(boolean pretopi); }
    private static final class Grupa {
        final String kljuc; final JSONArray folderi;
        Grupa(String k, JSONArray f) { kljuc = k; folderi = f; }
    }

    private static Mjenjac jedan;
    static synchronized Mjenjac od(Context c) { return jedan == null ? jedan = new Mjenjac(c.getApplicationContext()) : jedan; }

    private final Context c;
    private final SharedPreferences p;
    private final Handler glavna = new Handler(Looper.getMainLooper());
    final Handler radnik;
    final Set<Gledalac> gledaoci = new CopyOnWriteArraySet<>();
    private volatile JSONObject cfg;
    private final Set<Long> izbacene;
    /** Ne mogu se otvoriti (oštećene, ili memorija još nije spremna); pokušava se opet poslije gašenja ekrana. Samo nit "slike". */
    private final Set<Long> neispravne = new HashSet<>();

    private Mjenjac(Context c) {
        this.c = c;
        p = c.getSharedPreferences("pozadine", 0);
        HandlerThread t = new HandlerThread("slike", android.os.Process.THREAD_PRIORITY_DEFAULT);
        t.start();
        radnik = new Handler(t.getLooper());
        JSONObject o;
        try {
            o = new JSONObject(p.getString("cfg", "{}"));
            if (o.length() == 0) o = new JSONObject("{\"albums\":[],\"order\":\"random\",\"unlock\":1,\"every\":0,\"tap\":true,\"fit\":\"fill\",\"parallax\":false,\"fade\":true,\"blur\":0,\"dim\":0,\"rules\":[]}");
        } catch (JSONException e) { o = new JSONObject(); }
        cfg = o;
        izbacene = Collections.synchronizedSet(new HashSet<>(brojevi("izbacene")));
    }

    /** Ne mijenjati vraćeni objekat; nova podešavanja idu kroz sacuvaj(). */
    JSONObject cfg() { return cfg; }
    long trenutna() { return p.getLong("slika", -1); }
    boolean zadrzana() { return p.getBoolean("zadrzana", false); }
    int brojIzbacenih() { return izbacene.size(); }
    boolean imaPrethodnu() { return brojevi("istorija").size() > 1; }
    String grupa() { return p.getString("grupa", ""); }

    /** otkljucan, ugasen, pocetni, dodir ili provjera (prošlo vrijeme, punjač, tema...) */
    void dogadjaj(String sta) {
        radnik.post(() -> {
            if (sta.equals("ugasen")) neispravne.clear();
            if (zadrzana()) return;
            long od = System.currentTimeMillis() - p.getLong("kad", 0);
            boolean treba = false;
            if (sta.equals("otkljucan")) {
                int n = cfg.optInt("unlock"), k = p.getInt("otkljucavanja", 0) + 1;
                treba = n > 0 && k >= n;
                p.edit().putInt("otkljucavanja", treba ? 0 : k).apply();
            }
            else if (sta.equals("ugasen")) treba = cfg.optBoolean("off");
            else if (sta.equals("pocetni")) treba = cfg.optBoolean("home") && (od < 0 || od > 1500);
            else if (sta.equals("dodir")) treba = cfg.optBoolean("tap");
            List<Grupa> g = vazece();
            if (treba || isteklo(od) || trenutna() < 0 || !g.get(0).kljuc.equals(grupa())) nova(g);
        });
    }

    private boolean isteklo(long od) {
        int m = cfg.optInt("every");
        if (od < 0) return m != 0; // sat je vraćen unazad
        if (m > 0) return od >= m * 60000L;
        if (m == 0) return false;
        Calendar a = Calendar.getInstance(), b = Calendar.getInstance();
        b.setTimeInMillis(p.getLong("kad", 0));
        return a.get(Calendar.DAY_OF_YEAR) != b.get(Calendar.DAY_OF_YEAR) || a.get(Calendar.YEAR) != b.get(Calendar.YEAR);
    }

    /** Pravila koja sad važe, redom, i na kraju osnovni folderi. */
    private List<Grupa> vazece() {
        List<Grupa> l = new ArrayList<>();
        JSONArray r = cfg.optJSONArray("rules");
        if (r != null && r.length() > 0) {
            Uslovi.Sada s = sada();
            for (int i = 0; i < r.length(); i++) {
                JSONObject o = r.optJSONObject(i);
                if (o == null) continue;
                JSONArray f = o.optJSONArray("albums");
                if (f != null && f.length() > 0 && Uslovi.vazi(o, s)) l.add(new Grupa(o.optString("id"), f));
            }
        }
        l.add(new Grupa("", cfg.optJSONArray("albums")));
        return l;
    }

    private Uslovi.Sada sada() {
        Uslovi.Sada s = new Uslovi.Sada();
        Calendar k = Calendar.getInstance();
        s.minut = k.get(Calendar.HOUR_OF_DAY) * 60 + k.get(Calendar.MINUTE);
        s.dan = (k.get(Calendar.DAY_OF_WEEK) + 5) % 7 + 1;
        s.mjesec = k.get(Calendar.MONTH) + 1;
        Intent b = c.registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
        s.baterija = b == null ? 100 : b.getIntExtra(BatteryManager.EXTRA_LEVEL, 100) * 100 / Math.max(1, b.getIntExtra(BatteryManager.EXTRA_SCALE, 100));
        s.punjac = b != null && b.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) != 0;
        s.tamno = (c.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        return s;
    }

    private List<Long> slike(Grupa g) {
        Set<Long> bez = new HashSet<>(izbacene);
        bez.addAll(neispravne);
        return Galerija.slike(c, g.folderi, cfg.optString("order", "random"), cfg.optBoolean("upright"), bez);
    }

    /** Bira sljedeću sliku iz prve grupe koja ih ima. Pamti prvu važeću grupu, da se prazna ne provjerava svake minute. */
    private void nova(List<Grupa> grupe) {
        SharedPreferences.Editor e = p.edit().putString("grupa", grupe.get(0).kljuc);
        for (Grupa g : grupe) {
            List<Long> sve = slike(g);
            if (sve.isEmpty()) continue;
            long sad = trenutna(), id;
            if (cfg.optString("order", "random").equals("random")) {
                // nasumično, ali se nijedna ne ponavlja dok sve ne prođu
                String k = "vidjene_" + g.kljuc;
                List<Long> v = brojevi(k), ostale = new ArrayList<>(sve);
                ostale.removeAll(new HashSet<>(v));
                ostale.remove(sad);
                if (ostale.isEmpty()) { v.clear(); ostale = new ArrayList<>(sve); if (sve.size() > 1) ostale.remove(sad); }
                id = ostale.get(new Random().nextInt(ostale.size()));
                v.add(id);
                e.putString(k, spoji(v));
            } else {
                String k = "mjesto_" + g.kljuc;
                id = sve.get((sve.indexOf(p.getLong(k, -1)) + 1) % sve.size());
                e.putLong(k, id);
            }
            List<Long> ist = brojevi("istorija");
            ist.add(id);
            while (ist.size() > 50) ist.remove(0);
            e.putString("istorija", spoji(ist));
            postavi(e, id, true);
            return;
        }
        postavi(e, -1, true);
    }

    private void postavi(SharedPreferences.Editor e, long id, boolean pretopi) {
        e.putLong("slika", id).putLong("kad", System.currentTimeMillis()).apply();
        javi(pretopi);
    }
    private void javi(boolean pretopi) { glavna.post(() -> { for (Gledalac g : gledaoci) g.promjena(pretopi); }); }

    void sljedeca() { radnik.post(() -> { p.edit().putBoolean("zadrzana", false).apply(); nova(vazece()); }); }

    void prethodna() {
        radnik.post(() -> {
            List<Long> l = brojevi("istorija");
            if (l.size() < 2) return;
            l.remove(l.size() - 1);
            postavi(p.edit().putString("istorija", spoji(l)), l.get(l.size() - 1), true);
        });
    }

    void zadrzi(boolean da) { radnik.post(() -> { p.edit().putBoolean("zadrzana", da).apply(); javi(false); }); }

    /** Trenutnu sliku više ne prikazuje. Slika ostaje u galeriji. */
    void izbaci() {
        radnik.post(() -> {
            long id = trenutna();
            if (id < 0) return;
            izbacene.add(id);
            List<Long> l = brojevi("istorija");
            l.removeAll(Collections.singleton(id));
            p.edit().putString("izbacene", spoji(izbacene)).putString("istorija", spoji(l)).putBoolean("zadrzana", false).apply();
            nova(vazece());
        });
    }
    void vratiIzbacene() { radnik.post(() -> { izbacene.clear(); p.edit().remove("izbacene").apply(); javi(false); }); }

    /** Slika se ne može otvoriti: obrisana je ili oštećena. */
    void neispravna(long id) {
        radnik.post(() -> {
            if (id != trenutna()) return;
            neispravne.add(id);
            List<Long> l = brojevi("istorija");
            l.removeAll(Collections.singleton(id));
            p.edit().putString("istorija", spoji(l)).putBoolean("zadrzana", false).apply();
            nova(vazece());
        });
    }

    void sacuvaj(String s) {
        final JSONObject o;
        try { o = new JSONObject(s); } catch (JSONException e) { return; }
        radnik.post(() -> {
            cfg = o;
            SharedPreferences.Editor e = p.edit().putString("cfg", o.toString());
            Set<String> ids = new HashSet<>(Collections.singleton(""));
            JSONArray r = o.optJSONArray("rules");
            for (int i = 0; r != null && i < r.length(); i++) ids.add(r.optJSONObject(i).optString("id"));
            for (String k : p.getAll().keySet()) if ((k.startsWith("vidjene_") || k.startsWith("mjesto_")) && !ids.contains(k.substring(k.indexOf('_') + 1))) e.remove(k);
            e.apply();
            osvjezi();
        });
    }

    /** Poslije novih podešavanja ili dozvole: nova slika samo ako trenutna ne pripada folderima koji važe. */
    void osvjezi() {
        radnik.post(() -> {
            if (!zadrzana() || trenutna() < 0) {
                List<Grupa> g = vazece();
                for (Grupa x : g) {
                    List<Long> l = slike(x);
                    if (l.isEmpty()) continue;
                    if (!l.contains(trenutna())) { nova(g); return; }
                    p.edit().putString("grupa", g.get(0).kljuc).apply();
                    javi(false);
                    return;
                }
                if (trenutna() >= 0) { nova(g); return; }
            }
            javi(false);
        });
    }

    private List<Long> brojevi(String k) {
        List<Long> l = new ArrayList<>();
        for (String s : p.getString(k, "").split(",")) if (!s.isEmpty()) l.add(Long.parseLong(s));
        return l;
    }
    private static String spoji(Collection<Long> l) {
        StringBuilder b = new StringBuilder();
        for (long x : l) b.append(b.length() == 0 ? "" : ",").append(x);
        return b.toString();
    }
}
