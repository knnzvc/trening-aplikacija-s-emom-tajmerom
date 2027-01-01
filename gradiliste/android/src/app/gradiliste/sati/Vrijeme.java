package app.gradiliste.sati;

import android.app.job.*;
import android.content.*;
import java.io.*;
import java.net.*;
import java.util.*;
import org.json.*;

/** Prognoza padavina za Tjentište sa Yr-a (norveška meteorološka služba, api.met.no). Šalju se samo koordinate mjesta. Svaka 3 sata, i kad aplikacija nije otvorena. */
public class Vrijeme extends JobService {
    static final int POSAO = 31;
    static final int DANA = 4;
    static final String ADRESA = "https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=43.347&lon=18.69";

    /* ---- Računanje, bez Androida ---- */

    /** Odgovor servisa u [{dan, kisa: mm, snijeg: cm}] za danas i naredna tri dana; današnji dan je od sada do ponoći.
        Prva dva-tri dana su po satima, kasnije po 6 sati. 1 mm padavina je oko 1 cm snijega, a susnježica je pola-pola. */
    static JSONArray dani(String odgovor, Calendar sad) throws JSONException {
        JSONArray t = new JSONObject(odgovor).getJSONObject("properties").getJSONArray("timeseries"), r = new JSONArray();
        java.text.SimpleDateFormat f = new java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US);
        f.setTimeZone(TimeZone.getTimeZone("UTC"));
        Map<String, double[]> m = new TreeMap<>();
        for (int i = 0; i < t.length(); i++) {
            JSONObject x = t.getJSONObject(i).getJSONObject("data"), p = x.has("next_1_hours") ? x.getJSONObject("next_1_hours") : x.optJSONObject("next_6_hours");
            if (p == null) continue;
            Calendar k = (Calendar) sad.clone();
            try { k.setTime(f.parse(t.getJSONObject(i).getString("time"))); } catch (java.text.ParseException e) { throw new JSONException("vrijeme"); }
            double mm = p.getJSONObject("details").optDouble("precipitation_amount", 0);
            String znak = p.getJSONObject("summary").optString("symbol_code");
            double s = znak.contains("snow") ? 1 : znak.contains("sleet") ? 0.5 : 0;
            double[] d = m.get(iso(k));
            if (d == null) m.put(iso(k), d = new double[2]);
            d[0] += mm * (1 - s); d[1] += mm * s;
        }
        for (Map.Entry<String, double[]> e : m.entrySet()) if (e.getKey().compareTo(iso(sad)) >= 0 && r.length() < DANA)
            r.put(new JSONObject().put("dan", e.getKey()).put("kisa", Math.round(e.getValue()[0])).put("snijeg", Math.round(e.getValue()[1])));
        return r;
    }

    /** Dodaje vrijeme po satima u {"2027-01-05": {"13": [temperatura, mm, snijega]}}: za današnji dan i unaprijed vrijedi novija prognoza, a prošli sati ostaju kako su zadnji put najavljeni.
        Čuva se zadnjih 8 dana. */
    static void poSatima(String odgovor, JSONObject sati, Calendar sad) throws JSONException {
        JSONArray t = new JSONObject(odgovor).getJSONObject("properties").getJSONArray("timeseries");
        java.text.SimpleDateFormat f = new java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US);
        f.setTimeZone(TimeZone.getTimeZone("UTC"));
        Calendar kraj = (Calendar) sad.clone(), od = (Calendar) sad.clone();
        kraj.add(Calendar.DAY_OF_MONTH, 1); od.add(Calendar.DAY_OF_MONTH, -8);
        for (int i = 0; i < t.length(); i++) {
            JSONObject x = t.getJSONObject(i).getJSONObject("data"), p = x.optJSONObject("next_1_hours"), a = x.optJSONObject("instant");
            a = a == null ? null : a.optJSONObject("details");
            if (p == null || a == null || !a.has("air_temperature")) continue;
            Calendar k = (Calendar) sad.clone();
            try { k.setTime(f.parse(t.getJSONObject(i).getString("time"))); } catch (java.text.ParseException e) { throw new JSONException("vrijeme"); }
            if (iso(k).compareTo(iso(kraj)) > 0) break;
            String znak = p.getJSONObject("summary").optString("symbol_code");
            double mm = p.getJSONObject("details").optDouble("precipitation_amount", 0);
            if (!sati.has(iso(k))) sati.put(iso(k), new JSONObject());
            sati.getJSONObject(iso(k)).put(String.valueOf(k.get(Calendar.HOUR_OF_DAY)), new JSONArray().put(a.getDouble("air_temperature")).put(mm).put(znak.contains("snow") ? mm : znak.contains("sleet") ? mm / 2 : 0));
        }
        for (Iterator<String> k = sati.keys(); k.hasNext(); ) if (k.next().compareTo(iso(od)) < 0) k.remove();
    }

    /** Za dnevnik radova: [{dan, min, max: °C od 7 do 18 h, kisa: mm, snijeg: cm za cijeli dan}]. Dan za koji nema bar 4 sata iz radnog vremena se preskače. */
    static JSONArray bilo(JSONObject sati) throws JSONException {
        JSONArray r = new JSONArray();
        for (Iterator<String> i = sati.keys(); i.hasNext(); ) {
            String dan = i.next();
            JSONObject d = sati.getJSONObject(dan);
            double min = 99, max = -99, kisa = 0, snijeg = 0;
            int n = 0;
            for (Iterator<String> j = d.keys(); j.hasNext(); ) {
                String h = j.next();
                JSONArray x = d.getJSONArray(h);
                kisa += x.getDouble(1) - x.getDouble(2); snijeg += x.getDouble(2);
                if (Integer.parseInt(h) < 7 || Integer.parseInt(h) > 18) continue;
                n++; min = Math.min(min, x.getDouble(0)); max = Math.max(max, x.getDouble(0));
            }
            if (n >= 4) r.put(new JSONObject().put("dan", dan).put("min", Math.round(min)).put("max", Math.round(max)).put("kisa", Math.round(kisa)).put("snijeg", Math.round(snijeg)));
        }
        return r;
    }

    /** Isto pravilo kao jako() u app.js: 1 velika količina, 2 vrlo velika. */
    static int nivo(JSONObject d) {
        long k = d.optLong("kisa"), s = d.optLong("snijeg");
        return k >= 50 || s >= 30 ? 2 : k >= 20 || s >= 10 ? 1 : 0;
    }

    private static final String[] DAN = { "Nedjelja", "Ponedjeljak", "Utorak", "Srijeda", "Četvrtak", "Petak", "Subota" };
    private static String iso(Calendar c) { return Podsjetnik.mjesec(c) + String.format(Locale.US, "-%02d", c.get(Calendar.DAY_OF_MONTH)); }

    /** „Sutra: kiša oko 35 mm“; isto piše padavine() u app.js. */
    static String red(JSONObject d, Calendar sad) {
        String dan = d.optString("dan");
        Calendar s = (Calendar) sad.clone(), x = new GregorianCalendar(Integer.parseInt(dan.substring(0, 4)), Integer.parseInt(dan.substring(5, 7)) - 1, Integer.parseInt(dan.substring(8)));
        s.add(Calendar.DAY_OF_MONTH, 1);
        String kad = dan.equals(iso(sad)) ? "Danas" : dan.equals(iso(s)) ? "Sutra" : DAN[x.get(Calendar.DAY_OF_WEEK) - 1] + " " + x.get(Calendar.DAY_OF_MONTH) + "." + (x.get(Calendar.MONTH) + 1) + ".";
        long k = d.optLong("kisa"), n = d.optLong("snijeg");
        return kad + ": " + (k >= 5 || n < 1 ? "kiša oko " + k + " mm" : "") + (k >= 5 && n >= 1 ? ", " : "") + (n >= 1 ? "snijeg oko " + n + " cm" : "");
    }

    /** Dani s velikom količinom od danas; novi = samo ako je neki od njih nov ili jači nego što je već javljeno (tada ih upiše u javljeno). */
    static List<String> zaJaviti(JSONArray dani, JSONObject javljeno, Calendar sad) throws JSONException {
        List<String> l = new ArrayList<>();
        boolean novo = false;
        for (int i = 0; i < dani.length(); i++) {
            JSONObject d = dani.getJSONObject(i);
            String dan = d.getString("dan");
            if (nivo(d) == 0 || dan.compareTo(iso(sad)) < 0) continue;
            l.add(red(d, sad));
            if (nivo(d) > javljeno.optInt(dan)) { novo = true; javljeno.put(dan, nivo(d)); }
        }
        for (Iterator<String> k = javljeno.keys(); k.hasNext(); ) if (k.next().compareTo(iso(sad)) < 0) k.remove();
        return novo ? l : new ArrayList<String>();
    }

    /* ---- Android ---- */

    private static SharedPreferences pref(Context c) { return c.getSharedPreferences("vrijeme", MODE_PRIVATE); }
    /** {kad, dani, bilo}; kad = 0 dok prognoza još nije stigla. */
    static String stanje(Context c) { return "{\"kad\":" + pref(c).getLong("kad", 0) + ",\"dani\":" + pref(c).getString("dani", "[]") + ",\"bilo\":" + pref(c).getString("bilo", "[]") + "}"; }
    static boolean staro(Context c) { long p = System.currentTimeMillis() - pref(c).getLong("kad", 0); return p < 0 || p > 3600000L; }

    static void zakazi(Context c) {
        JobScheduler js = c.getSystemService(JobScheduler.class);
        if (js.getPendingJob(POSAO) == null) js.schedule(new JobInfo.Builder(POSAO, new ComponentName(c, Vrijeme.class)).setPeriodic(3 * 3600000L).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true).build());
    }

    /** Preuzima prognozu; zove se van glavne niti. */
    static synchronized boolean preuzmi(Context c) {
        try {
            HttpURLConnection h = (HttpURLConnection) new URL(ADRESA).openConnection();
            h.setConnectTimeout(15000); h.setReadTimeout(15000); h.setUseCaches(false);
            h.setRequestProperty("User-Agent", "GradilisteApp/1.0"); // servis traži naziv aplikacije
            if (h.getResponseCode() != 200) return false;
            JSONArray d;
            JSONObject s = new JSONObject(pref(c).getString("sati", "{}"));
            try (InputStream in = h.getInputStream()) { String t = Kopija.tekst(in, 1000000); d = dani(t, Calendar.getInstance()); poSatima(t, s, Calendar.getInstance()); }
            if (d.length() == 0) return false;
            pref(c).edit().putString("dani", d.toString()).putString("sati", s.toString()).putString("bilo", bilo(s).toString()).putLong("kad", System.currentTimeMillis()).commit();
            return true;
        } catch (IOException | JSONException | RuntimeException e) { return false; } // ostaje stara do sljedećeg puta
    }

    /** Obavještenje o velikoj količini padavina. Noću i na odmoru se ne javlja: čeka jutro (Podsjetnik u 8:00), odnosno kraj odmora. */
    static synchronized void javi(Context c) {
        Calendar sad = Calendar.getInstance();
        int h = sad.get(Calendar.HOUR_OF_DAY);
        if (h < 7 || h >= 21 || !Podsjetnik.ukljucen(c) || Podsjetnik.odmor(c) || Podsjetnik.iskljuceno(c, Podsjetnik.PADAVINE) || !Podsjetnik.nm(c).areNotificationsEnabled() || System.currentTimeMillis() - pref(c).getLong("kad", 0) > 24 * 3600000L) return;
        try {
            JSONObject j = new JSONObject(pref(c).getString("javljeno", "{}"));
            List<String> l = zaJaviti(new JSONArray(pref(c).getString("dani", "[]")), j, sad);
            if (l.isEmpty()) return;
            Podsjetnik.padavine(c, android.text.TextUtils.join("\n", l));
            pref(c).edit().putString("javljeno", j.toString()).commit();
        } catch (JSONException e) { /* sljedeća prognoza */ }
    }

    @Override public boolean onStartJob(final JobParameters p) {
        new Thread(new Runnable() { @Override public void run() {
            if (preuzmi(Vrijeme.this)) javi(Vrijeme.this);
            jobFinished(p, false);
        } }).start();
        return true;
    }
    @Override public boolean onStopJob(JobParameters p) { return false; }
}
