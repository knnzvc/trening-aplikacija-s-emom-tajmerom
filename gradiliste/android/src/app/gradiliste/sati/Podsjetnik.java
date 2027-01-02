package app.gradiliste.sati;

import android.app.*;
import android.content.*;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.text.TextUtils;
import android.service.notification.StatusBarNotification;
import java.io.*;
import java.util.*;
import org.json.*;

/**
 * Dnevna obavještenja. 8:00 podsjetnik da se upiše ko je na poslu; 8:15 broj doručaka za Viber (ta dva vremena i 17:20 korisnik može promijeniti u podešavanjima);
 * 15 minuta poslije doručka zadnja provjera: ponavlja dok obroci nisu javljeni za tačan broj ljudi, ili opominje da ništa nije upisano.
 * 17:20 podsjetnik za sate, ako ih neko od prisutnih na satnici još nema (dan počinje u 7:00 i traje bar 10 sati).
 * 15:00 broj večera za Viber (rade i spavaju na gradilištu); 15:30 ponavlja ako nije javljen za tačan broj ljudi.
 * Zadnji dan u mjesecu u 12:00 (ili prvi termin poslije toga) poruka radnicima da pošalju sate; bira se u aplikaciji, Viber šalje korisnik.
 * Od prvog do petog u 10:00, 14:00 i 17:00 potvrda sati za prošli mjesec, dok nisu potvrđeni svi radnici; poslije petog se mjesec sam zaključa.
 * Kad je mjesec zaključan: čestitka radniku s najviše sati i radniku s najvećom zaradom. Od 15. svaki dan u 9:00 plate za prošli mjesec, dok se ne označe kao isplaćene.
 * Praznici: gotova čestitka za grupu, Nova godina, Badnje veče i Srpska Nova godina u 16:00, Božić, Bogojavljenje i Vaskrs u 8:00.
 * Velike padavine na Tjentištu: čim ih prognoza najavi, od 7 do 21 h (Vrijeme.java).
 * 20:00 svaki dan broj današnjih poziva od 7 do 17 h, ako je pristup dozvoljen.
 * 10:00 dnevnik radova, ako za danas još nije upisan. TO DO: na puni sat od 8:00 do 17:00 dok ima nezavršenih zadataka.
 * 9:00 registracija auta: 30, 25, 15 i 7 dana prije isteka, zatim svaki dan dok se ne upiše novi datum.
 * 9:00 HTZ oprema: 10 dana prije nego što prođe godina od zaduženja, jednom za svako zaduženje.
 * 9:00 kvar koji nije popravljen: kad prođe više od 3 dana od kvara ili od zadnje poruke na Viber, pa opet svaka 3 dana.
 */
public class Podsjetnik extends BroadcastReceiver {
    static final int[] MINUTE = { 8 * 60, 8 * 60 + 15, 8 * 60 + 30, 9 * 60, 10 * 60, 11 * 60, 12 * 60, 13 * 60, 14 * 60, 15 * 60, 15 * 60 + 30, 16 * 60, 17 * 60, 17 * 60 + 20, 20 * 60, 8 * 60 };
    static final int NISTA = 0, UPISI = 1, OBROCI = 2, SATI = 3, REGISTRACIJA = 4, KOPIJA = 5, DNEVNIK = 6, ZADACI = 7, VECERE = 8, PORUKA = 9, GORIVO = 10, HTZ = 11, KVAR = 12, SIPANJE = 14, NAJBOLJI = 15, POTVRDA = 16, PLATE = 17, PRAZNIK = 18, FAKTURA = 19, POZIVI = 20, PADAVINE = 21, MASINE = 22, LISTOVI = 23, BETON = 24, CISTERNA = 25, MJERENJE = 26, PODNE = 6, DVADESET = 14, CETRNAEST = 8, SEDAMNAEST = 12, CETIRI = 11, OSAM = 15, DEVET = 3, DESET = 4, TRI = 9, TRI_I_PO = 10, VECE = 13;
    static final String ALARM = "app.gradiliste.sati.ALARM", PRESKOCI = "app.gradiliste.sati.PRESKOCI", KASNIJE = "app.gradiliste.sati.KASNIJE", KANAL = "podsjetnici", VIBER = "com.viber.voip";

    /* ---- Računanje, bez Androida ---- */

    /** Šta poslati u terminu; javljeno = za koliko su ljudi obroci već javljeni u Viber, -1 ako nisu. */
    static int odluka(int termin, int ljudi, int bezSati, int javljeno) {
        if (termin == VECE) return bezSati > 0 ? SATI : NISTA;
        if (termin >= DEVET) return NISTA; // i OSAM: praznici, prognoza i TO DO ostaju u 8:00 i kad se vrijeme za upis promijeni
        if (ljudi == 0) return UPISI;
        if (termin == 0 || ljudi == javljeno) return NISTA;
        return OBROCI;
    }

    /** Prvi termin poslije zadanog trenutka: {vrijeme, redni broj}. */
    static long[] sljedeci(Calendar sad) { return sljedeci(sad, MINUTE); }
    static long[] sljedeci(Calendar sad, int[] minute) {
        for (int dan = 0; ; dan++) {
            long[] r = null;
            for (int i = 0; i < minute.length; i++) {
                Calendar c = (Calendar) sad.clone();
                c.add(Calendar.DAY_OF_MONTH, dan);
                c.set(Calendar.HOUR_OF_DAY, minute[i] / 60); c.set(Calendar.MINUTE, minute[i] % 60); c.set(Calendar.SECOND, 0); c.set(Calendar.MILLISECOND, 0);
                if (c.getTimeInMillis() > sad.getTimeInMillis() && (r == null || c.getTimeInMillis() < r[0])) r = new long[] { c.getTimeInMillis(), i };
            }
            if (r != null) return r;
        }
    }

    /** Termini s vremenima koja je korisnik izabrao (obavKad u app.js, ista pravila kao kadObav()): upis ljudi, doručak s ponavljanjem poslije 15 minuta i sati. */
    static int[] minute(String podaci) {
        int[] m = MINUTE.clone();
        m[0] = vrijeme(podaci, "dan", m[0], 4 * 60, 11 * 60);
        m[1] = vrijeme(podaci, "dorucak", m[1], 4 * 60, 11 * 60);
        m[2] = m[1] + 15;
        m[VECE] = vrijeme(podaci, "sati", m[VECE], 12 * 60, 23 * 60);
        return m;
    }
    private static int vrijeme(String podaci, String kljuc, int inace, int od, int doKad) {
        try {
            JSONObject o = new JSONObject(podaci).optJSONObject("obavKad");
            String t = o == null ? "" : o.optString(kljuc);
            if (!t.matches("\\d\\d:\\d\\d")) return inace;
            int m = Integer.parseInt(t.substring(0, 2)) * 60 + Integer.parseInt(t.substring(3));
            return m < od || m > doKad ? inace : m;
        } catch (JSONException e) { return inace; }
    }
    /** Svi termini u istom minutu kao zadani: jedan budilnik ih obavi zajedno. */
    static int[] zajedno(int[] minute, int termin) {
        int n = 0;
        int[] r = new int[minute.length];
        for (int i = 0; i < minute.length; i++) if (minute[i] == minute[termin]) r[n++] = i;
        return Arrays.copyOf(r, n);
    }
    private static boolean ima(int[] l, int x) { for (int y : l) if (y == x) return true; return false; }

    static boolean puniSat(int termin) { return termin == OSAM || (termin >= DEVET && termin < VECE && MINUTE[termin] % 60 == 0); }

    /** Tekstovi nezavršenih zadataka. */
    static List<String> zadaci(String podaci) {
        List<String> l = new ArrayList<>();
        try {
            JSONArray a = new JSONObject(podaci).optJSONArray("zadaci");
            for (int i = 0; a != null && i < a.length(); i++) if (a.getJSONObject(i).optString("uradjeno").isEmpty()) l.add(a.getJSONObject(i).optString("tekst"));
        } catch (JSONException e) { /* nema podataka */ }
        return l;
    }

    static boolean imaDnevnik(String podaci, Calendar dan) {
        try {
            JSONObject m = new JSONObject(podaci).getJSONObject("mjeseci").optJSONObject(String.format(Locale.US, "%04d-%02d", dan.get(Calendar.YEAR), dan.get(Calendar.MONTH) + 1)), d = m == null ? null : m.optJSONObject("dnevnik");
            return d != null && !d.optString(String.valueOf(dan.get(Calendar.DAY_OF_MONTH))).isEmpty();
        } catch (JSONException e) { return false; }
    }

    /** Da li je dan u dnevniku upisan kao neradni (neradni() u app.js). */
    static boolean neradni(String podaci, Calendar dan) {
        try {
            JSONObject m = new JSONObject(podaci).getJSONObject("mjeseci").optJSONObject(mjesec(dan)), d = m == null ? null : m.optJSONObject("neradni");
            return d != null && d.has(String.valueOf(dan.get(Calendar.DAY_OF_MONTH)));
        } catch (JSONException e) { return false; }
    }

    /** Kolektivni odmor (naOdmoru() u app.js): {od, do}, oba dana uračunata. */
    static boolean odmor(String podaci, Calendar dan) {
        try {
            JSONObject o = new JSONObject(podaci).optJSONObject("odmor");
            String d = mjesec(dan) + String.format(Locale.US, "-%02d", dan.get(Calendar.DAY_OF_MONTH));
            return o != null && o.getString("od").compareTo(d) <= 0 && o.getString("do").compareTo(d) >= 0;
        } catch (JSONException e) { return false; }
    }
    static boolean odmor(Context c) { return odmor(podaci(c), Calendar.getInstance()); }

    /** Isto pravilo kao dodatak() u app.js. */
    static int obroka(int ljudi) { return ljudi == 0 ? 0 : ljudi > 10 ? ljudi + 2 : ljudi + 1; }

    /** Koliko obroka javiti, isto kao obrok() u app.js: od zadnjeg upisanog broja i razlike u broju ljudi, a dok ništa nije upisano po broju ljudi. */
    static int komada(String podaci, Calendar dan, String vrsta, int ljudi) {
        try {
            JSONObject o = new JSONObject(podaci).getJSONObject("mjeseci").getJSONObject(mjesec(dan)).getJSONObject(vrsta).getJSONObject(String.valueOf(dan.get(Calendar.DAY_OF_MONTH)));
            return Math.max(0, o.getInt("uk") + ljudi - o.getInt("ljudi"));
        } catch (JSONException e) { return vrsta.equals("obroci") ? obroka(ljudi) : ljudi; }
    }

    /** {koliko je radnika označeno na poslu tog dana, kolikima na satnici fale sati, za koliko su ljudi obroci javljeni (-1 nisu)}. */
    static int[] prisutni(String podaci, Calendar dan) {
        int[] r = { 0, 0, -1 };
        try {
            JSONObject m = new JSONObject(podaci).getJSONObject("mjeseci").optJSONObject(String.format(Locale.US, "%04d-%02d", dan.get(Calendar.YEAR), dan.get(Calendar.MONTH) + 1));
            JSONObject d = m == null ? null : m.getJSONObject("dani").optJSONObject(String.valueOf(dan.get(Calendar.DAY_OF_MONTH))), f = m == null ? null : m.optJSONObject("fiksno");
            JSONObject o = m == null ? null : m.optJSONObject("obroci");
            if (o != null) o = o.optJSONObject(String.valueOf(dan.get(Calendar.DAY_OF_MONTH)));
            if (o != null && o.optBoolean("javljeno")) r[2] = o.optInt("ljudi", -1);
            if (d != null) for (Iterator<String> k = d.keys(); k.hasNext(); ) {
                String id = k.next();
                r[0]++;
                if (d.isNull(id) && (f == null || !f.has(id))) r[1]++;
            }
        } catch (JSONException e) { /* nema podataka */ }
        return r;
    }

    /** Koliko ljudi na fiksnoj plati tog dana jede, a nisu u šihterici (spavaju: samo oni koji spavaju na gradilištu). Isto pravilo kao jedu() u app.js. */
    static int fiksniJedu(String podaci, Calendar dan, boolean spavaju) {
        int n = 0;
        try {
            JSONObject s = new JSONObject(podaci), m = s.getJSONObject("mjeseci").optJSONObject(mjesec(dan)), o = m == null ? null : m.optJSONObject("obrokF"), f = m == null ? null : m.optJSONObject("fiksno");
            String broj = String.valueOf(dan.get(Calendar.DAY_OF_MONTH));
            if (o != null) o = o.optJSONObject(broj);
            if (o == null || f == null) return 0;
            JSONObject d = m.getJSONObject("dani").optJSONObject(broj);
            JSONArray l = s.getJSONArray("radnici");
            for (int i = 0; i < l.length(); i++) {
                String id = l.getJSONObject(i).getString("id");
                if (o.has(id) && f.has(id) && (d == null || !d.has(id)) && (!spavaju || l.getJSONObject(i).optBoolean("spava"))) n++;
            }
        } catch (JSONException e) { /* nema podataka */ }
        return n;
    }

    /** {koliko prisutnih tog dana spava na gradilištu, za koliko su ljudi večere javljene (-1 nisu)}. */
    static int[] vecere(String podaci, Calendar dan) {
        int[] r = { 0, -1 };
        try {
            JSONObject s = new JSONObject(podaci), m = s.getJSONObject("mjeseci").optJSONObject(String.format(Locale.US, "%04d-%02d", dan.get(Calendar.YEAR), dan.get(Calendar.MONTH) + 1));
            if (m == null) return r;
            String broj = String.valueOf(dan.get(Calendar.DAY_OF_MONTH));
            JSONObject d = m.getJSONObject("dani").optJSONObject(broj), o = m.optJSONObject("vecere");
            if (o != null) o = o.optJSONObject(broj);
            if (o != null && o.optBoolean("javljeno")) r[1] = o.optInt("ljudi", -1);
            JSONArray l = s.optJSONArray("radnici");
            for (int i = 0; d != null && l != null && i < l.length(); i++) if (l.getJSONObject(i).optBoolean("spava") && d.has(l.getJSONObject(i).getString("id"))) r[0]++;
            r[0] += fiksniJedu(podaci, dan, true);
        } catch (JSONException e) { /* nema podataka */ }
        return r;
    }

    static boolean trebaVecera(int[] v) { return v[0] > 0 && v[0] != v[1]; }

    /** Zadnji dan u mjesecu od 12 do 20 h, ako ima radnika u spisku i poruka još nije poslana. */
    static boolean trebaPoruka(String podaci, Calendar c) {
        int h = c.get(Calendar.HOUR_OF_DAY);
        if (c.get(Calendar.DAY_OF_MONTH) != c.getActualMaximum(Calendar.DAY_OF_MONTH) || h < 12 || h >= 20) return false;
        try {
            JSONObject m = new JSONObject(podaci).getJSONObject("mjeseci").optJSONObject(mjesec(c)), s = m == null ? null : m.optJSONObject("spisak");
            return s != null && s.length() > 0 && m.optJSONObject("poruka") == null;
        } catch (JSONException e) { return false; }
    }

    /** Od kad se prate potvrda sati i isplata plata, isto kao PRATI_OD u app.js. */
    static final String PRATI_OD = "2026-12";

    static String prosli(Calendar c) { Calendar k = (Calendar) c.clone(); k.set(Calendar.DAY_OF_MONTH, 1); k.add(Calendar.MONTH, -1); return mjesec(k); }

    /** Isto što i zakljucan() u app.js. */
    static boolean zakljucan(JSONObject m, String k, Calendar c) {
        JSONObject s = m == null ? null : m.optJSONObject("spisak");
        if (s == null || s.length() == 0) return false;
        if (m.optBoolean("zakljucano") || (!m.optString("placeno").isEmpty() && m.has("obracun"))) return true;
        Calendar d = (Calendar) c.clone();
        d.clear();
        d.set(Integer.parseInt(k.substring(0, 4)), Integer.parseInt(k.substring(5)), 6);
        return c.getTimeInMillis() >= d.getTimeInMillis() && !m.optString("otkljucano").equals(mjesec(c) + String.format(Locale.US, "-%02d", c.get(Calendar.DAY_OF_MONTH)));
    }

    /** Radnici iz spiska za mjesec: id -> {sati * 100, zarada * 100, koliko dana fale sati (na satnici), 1 ako je radio}. */
    static Map<String, long[]> radili(JSONArray l, JSONObject m) throws JSONException {
        JSONObject prazno = new JSONObject(), dani = m.getJSONObject("dani"), f = m.optJSONObject("fiksno"), kor = m.optJSONObject("korekcija"), sp = m.getJSONObject("spisak");
        if (f == null) f = prazno;
        if (kor == null) kor = prazno;
        Map<String, long[]> sve = new LinkedHashMap<>();
        for (int i = 0; i < l.length(); i++) {
            String id = l.getJSONObject(i).getString("id");
            if (!sp.has(id)) continue;
            double zb = 0;
            int dan = 0, fali = 0;
            for (Iterator<String> x = dani.keys(); x.hasNext(); ) {
                JSONObject o = dani.getJSONObject(x.next());
                if (!o.has(id)) continue;
                if (o.isNull(id)) fali++; else { zb += o.getDouble(id); dan++; }
            }
            double sati = Math.max(0, Math.round((zb + kor.optDouble(id, 0)) * 100) / 100.0);
            boolean fik = f.has(id), radio = sati > 0 || zb > 0 || (fik && dan + fali > 0);
            sve.put(id, new long[] { Math.round(sati * 100), Math.round((fik ? f.getDouble(id) : sati * sp.optDouble(id, 0)) * 100), fik ? 0 : fali, radio ? 1 : 0 });
        }
        return sve;
    }

    /** Koliko radnika nije potvrdilo sate za prošli mjesec; od prvog do petog, dok nije zaključan. Isto što i nepotvrdjeni() u app.js. */
    static int nepotvrdjeni(String podaci, Calendar c) {
        String k = prosli(c);
        if (c.get(Calendar.DAY_OF_MONTH) > 5 || k.compareTo(PRATI_OD) < 0) return 0;
        try {
            JSONObject s = new JSONObject(podaci), m = s.getJSONObject("mjeseci").optJSONObject(k), p = m == null ? null : m.optJSONObject("potvrda");
            if (m == null || zakljucan(m, k, c)) return 0;
            int n = 0;
            for (Map.Entry<String, long[]> e : radili(s.getJSONArray("radnici"), m).entrySet())
                if ((e.getValue()[0] > 0 || e.getValue()[2] > 0) && (p == null || !p.has(e.getKey()) || Math.round(p.getDouble(e.getKey()) * 100) != e.getValue()[0])) n++;
            return n;
        } catch (JSONException e) { return 0; }
    }

    /** Mjeseci za koje plate nisu označene kao isplaćene: prošli od 15. u mjesecu, a raniji odmah. */
    static List<String> neplaceni(String podaci, Calendar c) {
        List<String> r = new ArrayList<>();
        String pr = prosli(c);
        try {
            JSONObject s = new JSONObject(podaci), sve = s.getJSONObject("mjeseci");
            for (Iterator<String> i = sve.keys(); i.hasNext(); ) {
                String k = i.next();
                JSONObject m = sve.getJSONObject(k);
                if (k.compareTo(PRATI_OD) < 0 || k.compareTo(pr) > 0 || (k.equals(pr) && c.get(Calendar.DAY_OF_MONTH) < 15) || !m.optString("placeno").isEmpty()) continue;
                boolean radio = false;
                for (long[] x : radili(s.getJSONArray("radnici"), m).values()) radio |= x[3] == 1;
                if (radio) r.add(k);
            }
        } catch (JSONException e) { /* nema podataka */ }
        Collections.sort(r);
        return r;
    }

    /** Isto što i najbolji() i najMjesec() u app.js: {mjesec, ko ima najviše sati, ko najveću zaradu}, ili null ako sati nisu zaključani, ako je prošao 12. ili su čestitke već poslane. */
    static String[] najbolji(String podaci, Calendar c) {
        if (c.get(Calendar.HOUR_OF_DAY) < 9) return null;
        try {
            JSONObject s = new JSONObject(podaci), sve = s.getJSONObject("mjeseci");
            String k = mjesec(c);
            if (!zakljucan(sve.optJSONObject(k), k, c)) { k = prosli(c); if (c.get(Calendar.DAY_OF_MONTH) > 12 || !zakljucan(sve.optJSONObject(k), k, c)) return null; }
            JSONObject m = sve.getJSONObject(k), poslano = m.optJSONObject("najbolji");
            JSONArray l = s.getJSONArray("radnici");
            Map<String, long[]> r = radili(l, m);
            long maxS = 0, maxZ = 0;
            for (long[] x : r.values()) if (x[3] == 1) { maxS = Math.max(maxS, x[0]); maxZ = Math.max(maxZ, x[1]); }
            StringBuilder a = new StringBuilder(), b = new StringBuilder();
            boolean ima = false;
            for (int i = 0; i < l.length(); i++) {
                String id = l.getJSONObject(i).getString("id"), ime = l.getJSONObject(i).optString("ime");
                long[] x = r.get(id);
                if (x == null || x[3] == 0) continue;
                boolean p = maxS > 0 && x[0] == maxS, z = maxZ > 0 && x[1] == maxZ;
                if (p) a.append(a.length() == 0 ? "" : ", ").append(ime);
                if (z) b.append(b.length() == 0 ? "" : ", ").append(ime);
                if ((p || z) && (poslano == null || !poslano.optBoolean(id))) ima = true;
            }
            return ima ? new String[] { k, a.toString(), b.toString() } : null;
        } catch (JSONException e) { return null; }
    }

    /** Isto što i praznik() u app.js: {oznaka, naziv} za taj dan i sat, ili null; poslano = čestitka je već otišla. */
    static String[] praznik(String podaci, Calendar c, boolean tacno) {
        int g = c.get(Calendar.YEAR), dan = (c.get(Calendar.MONTH) + 1) * 100 + c.get(Calendar.DAY_OF_MONTH), h = c.get(Calendar.HOUR_OF_DAY), a = g % 19, d = (19 * a + 15) % 30, n = d + (2 * (g % 4) + 4 * (g % 7) - d + 34) % 7 + 114;
        Calendar v = new GregorianCalendar(g, n / 31 - 1, n % 31 + 1);
        v.add(Calendar.DAY_OF_MONTH, 13);
        String[] p = dan == 1231 ? new String[] { "novagodina", "Nova godina" } : dan == 106 ? new String[] { "badnjevece", "Badnje veče" } : dan == 107 ? new String[] { "bozic", "Božić" }
            : dan == 113 ? new String[] { "srpskanova", "Srpska Nova godina" } : dan == 119 ? new String[] { "bogojavljenje", "Bogojavljenje" } : dan == (v.get(Calendar.MONTH) + 1) * 100 + v.get(Calendar.DAY_OF_MONTH) ? new String[] { "vaskrs", "Vaskrs" } : null;
        int sat = dan == 1231 || dan == 106 || dan == 113 ? 16 : 8;
        if (p == null || (tacno ? h != sat : h < sat)) return null;
        try { if (new JSONObject(podaci).getJSONObject("praznici").optBoolean(p[0] + "-" + g)) return null; } catch (JSONException e) { /* još ništa nije poslano */ }
        return p;
    }

    static final String[] MJESECI = { "januar", "februar", "mart", "april", "maj", "juni", "juli", "august", "septembar", "oktobar", "novembar", "decembar" };
    static String ime(String k) { return MJESECI[Integer.parseInt(k.substring(5)) - 1]; }

    static String mjesec(Calendar c) { return String.format(Locale.US, "%04d-%02d", c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1); }

    /** Dokle se stiglo s opominjanjem: "30", "25", "15", a od 7 dana svaki dan posebno; null dok je rano. */
    static String nivo(long dana) {
        return dana > 30 ? null : dana > 25 ? "30" : dana > 15 ? "25" : dana > 7 ? "15" : "dan " + dana;
    }

    static String kadIstice(long d) {
        return d < 0 ? "registracija je istekla" : d == 0 ? "registracija ističe danas" : d == 1 ? "registracija ističe sutra"
            : "registracija ističe za " + d + (d % 10 == 1 && d % 100 != 11 ? " dan" : " dana");
    }

    /** Koliko je dana do datuma (2027-01-15). */
    static long dana(String t, Calendar danas) {
        Calendar u = new GregorianCalendar(TimeZone.getTimeZone("UTC"));
        u.clear(); u.set(danas.get(Calendar.YEAR), danas.get(Calendar.MONTH), danas.get(Calendar.DAY_OF_MONTH));
        long sad = u.getTimeInMillis();
        u.clear(); u.set(Integer.parseInt(t.substring(0, 4)), Integer.parseInt(t.substring(5, 7)) - 1, Integer.parseInt(t.substring(8)));
        return Math.round((u.getTimeInMillis() - sad) / 864e5);
    }

    /** Auta koja se registruju: {id, naziv, istek (2027-01-15), dana do isteka}. */
    static List<String[]> registracije(String podaci, Calendar danas) {
        List<String[]> l = new ArrayList<>();
        try {
            JSONArray a = new JSONObject(podaci).optJSONArray("vozila");
            for (int i = 0; a != null && i < a.length(); i++) {
                JSONObject v = a.getJSONObject(i);
                String t = v.optString("istek");
                if (v.optBoolean("arhiva") || !v.optBoolean("reg") || !t.matches("\\d{4}-\\d\\d-\\d\\d")) continue;
                l.add(new String[] { v.getString("id"), v.optString("naziv"), t, String.valueOf(dana(t, danas)) });
            }
        } catch (JSONException e) { /* nema podataka */ }
        return l;
    }

    /** Neplaćene fakture za koje treba poslati poruku, isto kao cekaFaktura() u app.js: svaka 3 dana od zadnjeg slanja, a svaki dan dok nije nikome poslana. {id, firma, broj, "od kad se broji|koji put", poslana "da"/"ne"}. */
    static List<String[]> fakture(String podaci, Calendar danas) {
        List<String[]> l = new ArrayList<>();
        try {
            JSONArray a = new JSONObject(podaci).optJSONArray("fakture");
            for (int i = 0; a != null && i < a.length(); i++) {
                JSONObject f = a.getJSONObject(i), p = f.optJSONObject("poslano");
                String od = f.optString("dan"), x = f.optString("podsjeceno");
                if (x.compareTo(od) > 0) od = x;
                if (p != null) for (Iterator<String> k = p.keys(); k.hasNext(); ) { x = p.optString(k.next()); if (x.compareTo(od) > 0) od = x; }
                if (!f.optString("placeno").isEmpty() || !od.matches("\\d{4}-\\d\\d-\\d\\d")) continue;
                boolean poslana = p != null && p.length() > 0;
                long d = -dana(od, danas), n = poslana ? 3 : 1;
                if (d >= n) l.add(new String[] { f.getString("id"), f.optString("firma"), f.optString("broj"), od + "|" + d / n, poslana ? "da" : "ne" });
            }
        } catch (JSONException e) { /* nema podataka */ }
        return l;
    }

    /** Kvarovi za koje treba ponovo poslati poruku, isto kao stariKvar() u app.js: {id, vozilo, opis, "od kad se broji|koji put", koliko dana traje, dan kvara}. */
    static List<String[]> kvarovi(String podaci, Calendar danas) {
        List<String[]> l = new ArrayList<>();
        try {
            JSONObject s = new JSONObject(podaci);
            JSONArray a = s.optJSONArray("kvarovi"), v = s.optJSONArray("vozila");
            for (int i = 0; a != null && i < a.length(); i++) {
                JSONObject q = a.getJSONObject(i);
                String dan = q.optString("dan"), j = q.optString("javljeno"), od = j.compareTo(dan) > 0 ? j : dan, naziv = "(nepoznato)";
                if (!q.optString("popravljeno").isEmpty() || !dan.matches("\\d{4}-\\d\\d-\\d\\d") || !od.matches("\\d{4}-\\d\\d-\\d\\d")) continue;
                long d = -dana(od, danas);
                if (d <= 3) continue;
                for (int n = 0; v != null && n < v.length(); n++) if (v.getJSONObject(n).optString("id").equals(q.optString("vozilo"))) naziv = v.getJSONObject(n).optString("naziv");
                l.add(new String[] { q.getString("id"), naziv, q.optString("opis"), od + "|" + (d - 1) / 3, String.valueOf(-dana(dan, danas)), dan });
            }
        } catch (JSONException e) { /* nema podataka */ }
        return l;
    }

    /** Dani iz dnevnika koji duže od 3 dana čekaju štampu ili potpis nadzora, isto kao kasneListovi() u listovi.js. {naslov, tekst} ili null. */
    static String[] listovi(String podaci, Calendar danas) {
        List<String> l = new ArrayList<>();
        try {
            JSONObject s = new JSONObject(podaci), m = s.optJSONObject("mjeseci"), li = s.optJSONObject("listovi"), ob = s.optJSONObject("obrazac");
            String od = s.optString("dnOd"), vodi = ob == null ? "" : ob.optString("od");
            if (od.isEmpty() || m == null) return null;
            for (Iterator<String> i = m.keys(); i.hasNext();) {
                String k = i.next();
                JSONObject x = m.optJSONObject(k);
                if (x == null || !k.matches("\\d{4}-\\d\\d")) continue;
                for (int d = 1; d <= 31; d++) {
                    String n = "" + d, dan = k + (d < 10 ? "-0" : "-") + d;
                    if (dan.compareTo(od) < 0 || dan.compareTo(vodi) < 0) continue;
                    boolean ima = false;
                    for (String p : new String[] { "dnevnik", "dnevnikSlike", "dnPolja" }) { JSONObject o = x.optJSONObject(p); ima |= o != null && o.has(n); }
                    JSONObject dani = x.optJSONObject("dani"), tu = dani == null ? null : dani.optJSONObject(n), list = li == null ? null : li.optJSONObject(dan);
                    if ((ima || (tu != null && tu.length() > 0)) && (list == null || list.optString("pot").isEmpty()) && -dana(dan, danas) > 3) l.add(dan);
                }
            }
        } catch (JSONException e) { return null; }
        if (l.isEmpty()) return null;
        Collections.sort(l);
        StringBuilder t = new StringBuilder();
        for (int i = 0; i < l.size() && i < 4; i++) t.append(i == 0 ? "" : ", ").append(datum(l.get(i)));
        int z = l.size(), a = z % 10;
        return new String[] { "Dnevnik nije potpisan: " + z + (a == 1 && z % 100 != 11 ? " dan" : " dana"), t + (z > 4 ? " i još " + (z - 4) : "") + " Odštampaj listove i daj ih nadzoru na potpis." };
    }

    /** Radni sati i kilometri koje danas treba upisati, isto kao trebaStanje() u masine.js, i servisi koji su blizu (servis() u masine.js), ali oni samo ponedjeljkom
        ili uz ono prvo. {naslov, tekst} ili null. */
    static String[] masine(String podaci, Calendar danas) {
        List<String> st = new ArrayList<>(), se = new ArrayList<>();
        try {
            JSONObject s = new JSONObject(podaci);
            JSONArray v = s.optJSONArray("vozila"), r = s.optJSONArray("radnici"), l = s.optJSONArray("stanja");
            boolean svakih7 = "7".equals(s.optString("stanjaKad"));
            int d = danas.get(Calendar.DAY_OF_MONTH);
            long treba = svakih7 ? 7 : d == danas.getActualMaximum(Calendar.DAY_OF_MONTH) ? 1 : d <= 5 ? d + 1 : -1; // koliko dana najmanje mora biti star zadnji upis
            for (int i = 0; v != null && i < v.length(); i++) {
                JSONObject a = v.getJSONObject(i);
                if (a.optBoolean("arhiva")) continue;
                String id = a.optString("id"), zadnji = "", vrsta = a.optString("vrsta");
                double sad = 0;
                for (int n = 0; l != null && n < l.length(); n++) {
                    JSONObject x = l.getJSONObject(n);
                    String dan = x.optString("dan");
                    if (!id.equals(x.optString("vozilo")) || x.optBoolean("obrisano") || !dan.matches("\\d{4}-\\d\\d-\\d\\d")) continue;
                    if (dan.compareTo(zadnji) > 0 || (dan.equals(zadnji) && x.optDouble("stanje") > sad)) { zadnji = dan; sad = x.optDouble("stanje"); }
                }
                boolean radi = !zadnji.isEmpty();
                for (int n = 0; r != null && n < r.length() && !radi; n++) radi = !r.getJSONObject(n).optBoolean("arhiva") && id.equals(r.getJSONObject(n).optString("vozilo"));
                if (treba >= 0 && radi && !a.optBoolean("bezStanja") && (zadnji.isEmpty() || -dana(zadnji, danas) >= treba)) st.add(a.optString("naziv"));
                JSONArray q = a.optJSONArray("servisi");
                double na = a.optDouble("servisNa", 0), bio = -1;
                for (int n = 0; q != null && n < q.length(); n++) bio = Math.max(bio, q.getJSONObject(n).optDouble("stanje", -1));
                if (na > 0 && bio >= 0 && bio + na - Math.max(bio, sad) <= ("auto".equals(vrsta) ? 1000 : 25)) se.add(a.optString("naziv"));
            }
        } catch (JSONException e) { return null; }
        if (st.isEmpty() && (se.isEmpty() || danas.get(Calendar.DAY_OF_WEEK) != Calendar.MONDAY)) return null;
        String s = se.isEmpty() ? "" : "Servis: " + spoji(se) + ".";
        return st.isEmpty() ? new String[] { "Približio se servis", s } : new String[] { "Upiši radne sate i kilometre: " + st.size(), spoji(st) + ". Dodirni, poruka za radnika je napisana." + (s.isEmpty() ? "" : "\n" + s) };
    }
    private static String spoji(List<String> l) {
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < l.size() && i < 5; i++) b.append(i == 0 ? "" : ", ").append(l.get(i));
        return b + (l.size() > 5 ? " i još " + (l.size() - 5) : "");
    }

    /** Kome treba poručiti novu HTZ opremu, isto kao htz() u app.js: do godine od zaduženja je ostalo najviše 10 dana ili je prošla. Samo radnici iz spiska za ovaj mjesec,
        a dok spisak nije napravljen iz zadnjeg. {id, ime, "odijelo 52, cipele 43", datum zaduženja, kad prolazi godina, dana do toga}. */
    static List<String[]> htz(String podaci, Calendar danas) {
        List<String[]> l = new ArrayList<>();
        try {
            JSONObject s = new JSONObject(podaci), m = s.getJSONObject("mjeseci"), rade = null;
            String zadnji = "";
            for (Iterator<String> i = m.keys(); i.hasNext(); ) {
                String k = i.next();
                JSONObject sp = m.getJSONObject(k).optJSONObject("spisak");
                if (k.compareTo(mjesec(danas)) <= 0 && k.compareTo(zadnji) > 0 && sp != null && sp.length() > 0) { zadnji = k; rade = sp; }
            }
            JSONArray a = s.optJSONArray("radnici");
            for (int i = 0; rade != null && a != null && i < a.length(); i++) {
                JSONObject r = a.getJSONObject(i), h = r.optJSONObject("htz");
                String t = h == null ? "" : h.optString("datum");
                if (h == null || !h.optBoolean("zaduzio") || r.optBoolean("arhiva") || !rade.has(r.getString("id")) || !t.matches("\\d{4}-\\d\\d-\\d\\d")) continue;
                String rok = (Integer.parseInt(t.substring(0, 4)) + 1) + t.substring(4).replace("-02-29", "-02-28"), o = h.optString("odijelo"), c = h.optString("cipele");
                long d = dana(rok, danas);
                if (d <= 10) l.add(new String[] { r.getString("id"), r.optString("ime"), o.isEmpty() && c.isEmpty() ? "veličine nisu upisane"
                    : (o.isEmpty() ? "" : "odijelo " + o) + (o.isEmpty() || c.isEmpty() ? "" : ", ") + (c.isEmpty() ? "" : "cipele " + c), t, rok, String.valueOf(d) });
            }
        } catch (JSONException e) { /* nema podataka */ }
        return l;
    }

    /** {naslov, tekst} obavještenja za novu HTZ opremu. */
    static String[] tekstHtz(List<String[]> l) {
        if (l.size() == 1) {
            String[] r = l.get(0);
            long d = Long.parseLong(r[5]);
            return new String[] { "Poruči novu HTZ opremu: " + r[1], r[2].substring(0, 1).toUpperCase(Locale.ROOT) + r[2].substring(1) + ". Godina od zaduženja "
                + (d < 0 ? "je istekla" : d == 0 ? "ističe danas," : "ističe za " + d + (d == 1 ? " dan," : " dana,")) + " " + datum(r[4]) };
        }
        StringBuilder t = new StringBuilder();
        for (int i = 0; i < l.size() && i < 10; i++) t.append(i == 0 ? "" : "\n").append(l.get(i)[1]).append(": ").append(l.get(i)[2]);
        if (l.size() > 10) t.append("\n… i još ").append(l.size() - 10);
        return new String[] { "Poruči novu HTZ opremu: " + l.size() + (l.size() % 10 == 1 && l.size() % 100 != 11 ? " radnik" : " radnika"), t.toString() };
    }

    /** Ključ iz VRSTE_OBAV u app.js za vrstu obavještenja. */
    static String kljuc(int vrsta) {
        switch (vrsta) {
            case UPISI: return "dan";
            case OBROCI: return "dorucak";
            case VECERE: return "vecera";
            case DNEVNIK: return "dnevnik";
            case SATI: return "sati";
            case ZADACI: return "zadaci";
            case POZIVI: return "pozivi";
            case PORUKA: return "poruka";
            case POTVRDA: return "provjera";
            case NAJBOLJI: return "naj";
            case PLATE: return "plate";
            case FAKTURA: return "fak";
            case REGISTRACIJA: return "reg";
            case MASINE: return "masine";
            case KVAR: return "kvar";
            case SIPANJE: return "sipanje";
            case GORIVO: return "gorivo";
            case BETON: return "beton";
            case CISTERNA: case MJERENJE: return "cis";
            case LISTOVI: return "listovi";
            case HTZ: return "htz";
            case PADAVINE: return "vrijeme";
            case PRAZNIK: return "praznik";
            case KOPIJA: return "kopija";
            default: return "";
        }
    }

    /** Obavještenje koje je korisnik posebno isključio u podešavanjima. */
    static boolean iskljuceno(String podaci, String kljuc) {
        try { JSONObject o = new JSONObject(podaci).optJSONObject("obavNe"); return o != null && o.optBoolean(kljuc); } catch (JSONException e) { return false; }
    }
    static boolean iskljuceno(Context c, int vrsta) { return iskljuceno(podaci(c), kljuc(vrsta)); }
    static boolean iskljuceno(Context c, String kljuc) { return iskljuceno(podaci(c), kljuc); }

    /** Obavještenje telefona za stavku sa zvonceta u aplikaciji (početak ključa iz obavjestenja() u app.js). */
    static int vrsta(String stavka) {
        switch (stavka) {
            case "dan": return UPISI;
            case "dorucak": return OBROCI;
            case "vecera": return VECERE;
            case "dnevnik": return DNEVNIK;
            case "sati": return SATI;
            case "poruka": return PORUKA;
            case "naj": return NAJBOLJI;
            case "provjera": return POTVRDA;
            case "plate": return PLATE;
            case "vrijeme": return PADAVINE;
            case "praznik": return PRAZNIK;
            case "gorivo": return GORIVO;
            case "sipanje": return SIPANJE;
            case "beton": return BETON;
            case "cis": return CISTERNA;
            case "cismj": return MJERENJE;
            case "reg": return REGISTRACIJA;
            case "htz": return HTZ;
            case "kvar": return KVAR;
            case "stanja": case "servis": return MASINE;
            case "listovi": return LISTOVI;
            case "fak": return FAKTURA;
            case "kopija": return KOPIJA;
            case "zadaci": return ZADACI;
            default: return NISTA;
        }
    }

    static String datum(String t) { return Integer.parseInt(t.substring(8)) + "." + Integer.parseInt(t.substring(5, 7)) + "." + t.substring(0, 4) + "."; }
    static String datum(Calendar c) { return c.get(Calendar.DAY_OF_MONTH) + "." + (c.get(Calendar.MONTH) + 1) + "." + c.get(Calendar.YEAR) + "."; }

    /* ---- Android ---- */

    static SharedPreferences pref(Context c) { return c.getSharedPreferences("podsjetnik", Context.MODE_PRIVATE); }
    static boolean ukljucen(Context c) { return pref(c).getBoolean("ukljucen", true); }
    static NotificationManager nm(Context c) { return c.getSystemService(NotificationManager.class); }

    private static String podaci(Context c) {
        try { return Podaci.citaj(c); } catch (IOException e) { return ""; }
    }
    /** Kao prisutni(), a kad je iko označen na poslu, prvi broj su svi koji danas jedu. */
    static int[] danas(Context c) { int[] r = prisutni(podaci(c), Calendar.getInstance()); if (r[0] > 0) r[0] += fiksniJedu(podaci(c), Calendar.getInstance(), false); return r; }

    private static int poslano(Context c) {
        SharedPreferences p = pref(c);
        return datum(Calendar.getInstance()).equals(p.getString("poslanoDan", "")) ? p.getInt("poslanoBroj", -1) : -1;
    }

    /** „Danas se ne radi“, s obavještenja ili sa zvonceta u aplikaciji: do kraja dana nema podsjetnika, osim ako se neko ipak označi da je na poslu. */
    static void preskoci(Context c) { pref(c).edit().putString("preskoci", datum(Calendar.getInstance())).apply(); nm(c).cancel(UPISI); }
    static boolean neradi(Context c) { return danas(c)[0] == 0 && (neradni(podaci(c), Calendar.getInstance()) || datum(Calendar.getInstance()).equals(pref(c).getString("preskoci", ""))); }

    static void zakazi(Context c) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        int[] m = minute(podaci(c));
        long[] t = sljedeci(Calendar.getInstance(), m);
        pref(c).edit().putString("vremena", m[0] + "," + m[1] + "," + m[VECE]).apply();
        PendingIntent p = PendingIntent.getBroadcast(c, 0, new Intent(c, Podsjetnik.class).setAction(ALARM).putExtra("termini", zajedno(m, (int) t[1])), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        if (!ukljucen(c)) am.cancel(p); else tacno(am, t[0], p);
    }

    private static void tacno(AlarmManager am, long kad, PendingIntent p) {
        if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, kad, p);
        else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, kad, p);
    }

    /** Odmor je: skida sve što stoji, osim registracija, i prekida mjerenje kilometraže. Budilnik ostaje, pa se poslije odmora sve samo nastavi. */
    private static void utisaj(Context c) {
        for (StatusBarNotification s : nm(c).getActiveNotifications()) if (s.getId() != REGISTRACIJA) nm(c).cancel(s.getTag(), s.getId());
        Voznja.stani(c);
    }

    @Override public void onReceive(Context c, Intent i) {
        int[] tt = i.getIntArrayExtra("termini");
        if (tt == null) tt = new int[] { i.getIntExtra("termin", 0) };
        if (Intent.ACTION_BOOT_COMPLETED.equals(i.getAction())) Voznja.ugasen(c);
        if (odmor(c)) {
            utisaj(c);
            if (ALARM.equals(i.getAction()) && ukljucen(c) && ima(tt, DEVET)) registracije(c);
            zakazi(c); return;
        }
        Voznja.kreni(c);
        if (PRESKOCI.equals(i.getAction())) { preskoci(c); return; }
        if (KASNIJE.equals(i.getAction())) {
            nm(c).cancel(SATI);
            tacno(c.getSystemService(AlarmManager.class), System.currentTimeMillis() + 2 * 3600000L,
                PendingIntent.getBroadcast(c, 4, new Intent(c, Podsjetnik.class).setAction(ALARM).putExtra("termin", VECE), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
            return;
        }
        if (ALARM.equals(i.getAction()) && ukljucen(c) && ima(tt, DEVET)) { registracije(c); htz(c); kvarovi(c); masine(c); listovi(c); fakture(c); kopija(c); }
        if (ukljucen(c) && trebaPoruka(podaci(c), Calendar.getInstance())) poruka(c);
        if (ukljucen(c)) najbolji(c);
        if (ALARM.equals(i.getAction()) && ukljucen(c)) for (int t : tt) {
            if (t == OSAM || t == CETIRI) praznik(c);
            if (t == DEVET) plate(c);
            if (t == OSAM) Vrijeme.javi(c); // stiglo noću
            if (t == DVADESET) pozivi(c);
            if (t == DESET || t == CETRNAEST || t == SEDAMNAEST) potvrda(c);
        }
        if (ALARM.equals(i.getAction()) && ukljucen(c) && !neradi(c)) for (int termin : tt) {
            int o;
            int[] n = danas(c);
            o = odluka(termin, n[0], n[1], n[2]);
            if (o == UPISI) upisi(c, termin); else if (o == OBROCI && !iskljuceno(c, OBROCI)) obroci(c, n[0], false); else if (o == SATI) sati(c);
            if (termin == DESET && !imaDnevnik(podaci(c), Calendar.getInstance())) dnevnik(c);
            if (termin == TRI || termin == TRI_I_PO) vecere(c, false);
            if (puniSat(termin)) { zadaci(c, false); cisterna(c, termin); }
        }
        zakazi(c); // i poslije paljenja telefona, nove verzije ili promjene sata
    }

    private static Notification.Builder gradi(Context c, String naslov, String tekst) {
        NotificationChannel k = new NotificationChannel(KANAL, "Podsjetnici", NotificationManager.IMPORTANCE_HIGH);
        nm(c).createNotificationChannel(k);
        return new Notification.Builder(c, KANAL).setSmallIcon(R.drawable.znak).setColor(0xff222b33).setContentTitle(naslov).setContentText(tekst)
            .setStyle(new Notification.BigTextStyle().bigText(tekst)).setCategory(Notification.CATEGORY_REMINDER).setAutoCancel(true);
    }

    private static PendingIntent otvori(Context c, int kod, String sta) {
        return PendingIntent.getActivity(c, kod, new Intent(c, Main.class).putExtra(sta, true).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static void listovi(Context c) {
        if (iskljuceno(c, LISTOVI)) return;
        String[] m = listovi(podaci(c), Calendar.getInstance());
        if (m != null) nm(c).notify(LISTOVI, gradi(c, m[0], m[1]).setContentIntent(otvori(c, 23, "listovi")).build()); else nm(c).cancel(LISTOVI);
    }

    private static void masine(Context c) {
        if (iskljuceno(c, MASINE)) return;
        String[] m = masine(podaci(c), Calendar.getInstance());
        if (m != null) nm(c).notify(MASINE, gradi(c, m[0], m[1]).setContentIntent(otvori(c, 22, "masine")).build()); else nm(c).cancel(MASINE);
    }

    private static void registracije(Context c) {
        if (iskljuceno(c, REGISTRACIJA)) return;
        for (String[] v : registracije(podaci(c), Calendar.getInstance())) {
            long d = Long.parseLong(v[3]);
            String n = nivo(d), kljuc = "reg_" + v[0], stanje = v[2] + "|" + n;
            if (n == null || stanje.equals(pref(c).getString(kljuc, ""))) continue;
            PendingIntent p = PendingIntent.getActivity(c, 6, new Intent(c, Main.class).setAction("vozilo:" + v[0]).putExtra("vozilo", v[0]).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            nm(c).notify(v[0], REGISTRACIJA, gradi(c, v[1] + ": " + kadIstice(d), "Datum isteka: " + datum(v[2]) + " Dodirni da pošalješ poruku ili upišeš novi datum.")
                .setContentIntent(p).addAction(new Notification.Action.Builder(null, "Produžena je", p).build()).build());
            pref(c).edit().putString(kljuc, stanje).apply();
        }
    }

    private static void fakture(Context c) {
        if (iskljuceno(c, FAKTURA)) return;
        if (!nm(c).areNotificationsEnabled()) return;
        for (String[] f : fakture(podaci(c), Calendar.getInstance())) {
            String kljuc = "faktura_" + f[0];
            if (f[3].equals(pref(c).getString(kljuc, ""))) continue;
            boolean poslana = "da".equals(f[4]);
            PendingIntent p = PendingIntent.getActivity(c, 19, new Intent(c, Main.class).setAction("faktura:" + f[0]).putExtra("faktura", f[0]).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            nm(c).notify(f[0], FAKTURA, gradi(c, (poslana ? "Da li je plaćena faktura: " : "Pošalji fakturu na plaćanje: ") + f[1], (f[2].isEmpty() ? "" : "Br. " + f[2] + ". ") + (poslana ? "Dodirni i pošalji podsjetnik ili označi da je plaćena." : "Dodirni i pošalji je.")).setContentIntent(p).build());
            pref(c).edit().putString(kljuc, f[3]).apply();
        }
    }

    private static void kvarovi(Context c) {
        if (iskljuceno(c, KVAR)) return;
        if (!nm(c).areNotificationsEnabled()) return;
        for (String[] q : kvarovi(podaci(c), Calendar.getInstance())) {
            String kljuc = "kvar_" + q[0];
            if (q[3].equals(pref(c).getString(kljuc, ""))) continue;
            long d = Long.parseLong(q[4]);
            PendingIntent p = PendingIntent.getActivity(c, 14, new Intent(c, Main.class).setAction("kvar:" + q[0]).putExtra("kvar", q[0]).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            nm(c).notify(q[0], KVAR, gradi(c, "Još u kvaru: " + q[1], q[2] + "\nOd " + datum(q[5]) + ", već " + d + (d % 10 == 1 && d % 100 != 11 ? " dan" : " dana") + ". Dodirni i ponovo pošalji na Viber ili obriši kvar.").setContentIntent(p).build());
            pref(c).edit().putString(kljuc, q[3]).apply();
        }
    }

    /** Jedno obavještenje za sve koji su tog dana došli na red; svaki radnik samo jednom za isto zaduženje. */
    private static void htz(Context c) {
        if (iskljuceno(c, HTZ)) return;
        if (!nm(c).areNotificationsEnabled()) return;
        List<String[]> l = new ArrayList<>();
        StringBuilder oznaka = new StringBuilder();
        for (String[] r : htz(podaci(c), Calendar.getInstance())) if (!r[3].equals(pref(c).getString("htz_" + r[0], ""))) { l.add(r); oznaka.append(oznaka.length() == 0 ? "" : ",").append(r[0]); }
        if (l.isEmpty()) return;
        javiHtz(c, oznaka.toString(), l, false);
        SharedPreferences.Editor e = pref(c).edit();
        for (String[] r : l) e.putString("htz_" + r[0], r[3]);
        e.apply();
    }

    /** Oznaka obavještenja su radnici na koje se odnosi, pa ne zamjenjuje ranije koje još stoji. */
    private static void javiHtz(Context c, String oznaka, List<String[]> l, boolean tiho) {
        String[] t = tekstHtz(l);
        nm(c).notify(oznaka, HTZ, gradi(c, t[0], t[1]).setOnlyAlertOnce(tiho).setContentIntent(otvori(c, 13, "htz")).build());
    }

    /** Obrisano na zvoncetu u aplikaciji, pa ne treba da stoji ni ovdje. */
    static void skloni(Context c, String kljuc) {
        String[] k = kljuc.split(":", 3);
        int id = vrsta(k[0]);
        List<String> obrisani = new ArrayList<>();
        if (id == HTZ) for (String x : kljuc.substring(4).split(",")) obrisani.add(x.split("\\|")[0]);
        for (StatusBarNotification s : nm(c).getActiveNotifications()) {
            if (s.getId() != id || ((id == REGISTRACIJA || id == KVAR || id == FAKTURA || id == SIPANJE || id == BETON) && !k[1].equals(s.getTag()))) continue;
            if (id == HTZ) { // ostali radnici iz istog obavještenja ostaju
                List<String> oznaka = new ArrayList<>(Arrays.asList(s.getTag().split(",")));
                if (!oznaka.removeAll(obrisani)) continue;
                List<String[]> l = new ArrayList<>();
                for (String[] r : htz(podaci(c), Calendar.getInstance())) if (oznaka.contains(r[0])) l.add(r);
                if (!l.isEmpty()) javiHtz(c, TextUtils.join(",", oznaka), l, true);
            }
            nm(c).cancel(s.getTag(), id);
        }
    }

    private static void kopija(Context c) {
        if (iskljuceno(c, KOPIJA)) return;
        if (AutoKopija.kasni(c)) nm(c).notify(KOPIJA, gradi(c, "Kopija na Google Drive ne uspijeva", "Izmjene već tri dana nisu sačuvane. Dodirni i pogledaj šta treba.").setContentIntent(otvori(c, 7, "kopija")).build());
    }

    static void padavine(Context c, String tekst) {
        if (iskljuceno(c, PADAVINE)) return;
        nm(c).notify(PADAVINE, gradi(c, "Tjentište: najavljene velike padavine", tekst).setContentIntent(otvori(c, 21, "padavine")).build());
    }

    private static void pozivi(Context c) {
        if (iskljuceno(c, POZIVI)) return;
        try {
            JSONObject o = new JSONObject(Pozivi.danas(c));
            if (!o.optBoolean("dozvola") || !o.has("primljeni")) return;
            int p = o.getInt("primljeni"), u = o.getInt("upuceni"), n = o.getInt("propusteni");
            nm(c).notify(POZIVI, gradi(c, "Poziva danas: " + (p + u + n), "Od 7 do 17 h: primljeni " + p + ", upućeni " + u + ", propušteni " + n + ".").setContentIntent(otvori(c, 20, "pocetna")).build());
        } catch (JSONException e) { /* evidencija se ne može pročitati */ }
    }

    /* ---- Gorivo u cisterni: procjenu pravi planCisterne() u cisterna.js, a ovdje se samo gleda šta je do sada nastupilo ---- */
    /** {prag u litrima, zadnji upis} ili null dok ima dovoljno, ili je označeno da je gorivo poručeno. */
    static String[] cisterna(String podaci, Calendar sad) {
        try {
            JSONObject p = new JSONObject(podaci).optJSONObject("cisPlan");
            String dan = mjesec(sad) + String.format(Locale.US, "-%02d", sad.get(Calendar.DAY_OF_MONTH)), t = dan + String.format(Locale.US, "T%02d:%02d", sad.get(Calendar.HOUR_OF_DAY), sad.get(Calendar.MINUTE));
            if (p == null || dan.compareTo(p.optString("cuti")) < 0) return null;
            for (String prag : new String[] { "3000", "4000", "5000" }) if (!p.optString(prag).isEmpty() && p.optString(prag).compareTo(t) <= 0) return new String[] { prag, p.optString("b") };
        } catch (JSONException e) { /* nema podataka */ }
        return null;
    }
    static boolean mjeri(String podaci, Calendar sad) {
        try {
            JSONObject p = new JSONObject(podaci).optJSONObject("cisPlan");
            return p != null && !p.optString("mj").isEmpty() && p.optString("mj").compareTo(mjesec(sad) + String.format(Locale.US, "-%02d", sad.get(Calendar.DAY_OF_MONTH))) <= 0;
        } catch (JSONException e) { return false; }
    }
    /** Na 5.000 i 4.000 l jednom, a od 3.000 l svaka dva sata u radnom vremenu. */
    private static void cisterna(Context c, int termin) {
        if (iskljuceno(c, CISTERNA)) return;
        if (termin == DEVET && mjeri(podaci(c), Calendar.getInstance()))
            nm(c).notify(MJERENJE, gradi(c, "Izmjeri gorivo u cisterni", "Prošla su 3 dana. Dodirni i upiši koliko ima litara.").setContentIntent(otvori(c, 26, "mjerenje")).build());
        String[] x = cisterna(podaci(c), Calendar.getInstance());
        if (x == null) return;
        boolean kraj = x[0].equals("3000");
        String k = x[1] + ":" + x[0];
        if (kraj ? termin != OSAM && termin != DESET && termin != PODNE && termin != CETRNAEST && termin != CETIRI : k.equals(pref(c).getString("cisterna", ""))) return;
        pref(c).edit().putString("cisterna", k).apply();
        nm(c).notify(CISTERNA, gradi(c, kraj ? "Poruči gorivo: u cisterni je oko 3.000 l ili manje" : "Gorivo u cisterni: manje od " + x[0].charAt(0) + ".000 l", "Po procjeni potrošnje. Dodirni da javiš direktoru i poručiš gorivo.").setContentIntent(otvori(c, 25, "cisterna")).build());
    }
    private static void dnevnik(Context c) {
        if (iskljuceno(c, DNEVNIK)) return;
        nm(c).notify(DNEVNIK, gradi(c, "Upiši u dnevnik šta se radi", "Dodirni i opiši današnje radove.").setContentIntent(otvori(c, 8, "dnevnik")).build());
    }

    private static void vecere(Context c, boolean tiho) {
        if (iskljuceno(c, VECERE)) return;
        int[] v = vecere(podaci(c), Calendar.getInstance());
        if (!trebaVecera(v)) { nm(c).cancel(VECERE); return; }
        nm(c).notify(VECERE, gradi(c, "Javi broj večera: " + komada(podaci(c), Calendar.getInstance(), "vecere", v[0]), "Rade i spavaju na gradilištu. Dodirni i otvori Viber.").setOnlyAlertOnce(tiho).setContentIntent(otvori(c, 10, "vecere")).build());
    }

    private static void poruka(Context c) {
        if (iskljuceno(c, PORUKA)) return;
        String m = mjesec(Calendar.getInstance());
        if (m.equals(pref(c).getString("poruka", ""))) return;
        nm(c).notify(PORUKA, gradi(c, "Pošalji radnicima poruku za sate", "Zadnji je dan u mjesecu. Dodirni i pošalji im gotovu poruku na Viber ili WhatsApp.").setContentIntent(otvori(c, 11, "poruka")).build());
        pref(c).edit().putString("poruka", m).apply();
    }

    private static void potvrda(Context c) {
        if (iskljuceno(c, POTVRDA)) return;
        int n = nepotvrdjeni(podaci(c), Calendar.getInstance());
        if (n > 0) nm(c).notify(POTVRDA, gradi(c, "Potvrdi sate za " + ime(prosli(Calendar.getInstance())) + ": " + n + (n % 10 == 1 && n % 100 != 11 ? " radnik" : " radnika"),
            "Dodirni i pošalji poruku onima koji nisu odgovorili. Poslije 5. dana sati se sami zaključaju.").setContentIntent(otvori(c, 16, "provjera")).build());
    }

    private static void praznik(Context c) {
        if (iskljuceno(c, PRAZNIK)) return;
        String[] p = praznik(podaci(c), Calendar.getInstance(), true);
        if (p != null) nm(c).notify(PRAZNIK, gradi(c, p[1] + ": pošalji čestitku", "Poruka je napisana. Dodirni i pošalji je u grupu na Viberu.").setContentIntent(otvori(c, 18, "praznik")).build());
    }

    private static void plate(Context c) {
        if (iskljuceno(c, PLATE)) return;
        StringBuilder t = new StringBuilder();
        for (String k : neplaceni(podaci(c), Calendar.getInstance())) t.append(t.length() == 0 ? "" : ", ").append(ime(k));
        if (t.length() > 0) nm(c).notify(PLATE, gradi(c, "Isplati plate za " + t, "Kad ih isplatiš, dodirni i označi to u kartici Keš.").setContentIntent(otvori(c, 17, "plate")).build());
    }

    /** Jednom za svaki mjesec; iznosi se na obavještenju ne pišu. */
    private static void najbolji(Context c) {
        if (iskljuceno(c, NAJBOLJI)) return;
        String[] n = najbolji(podaci(c), Calendar.getInstance());
        if (n == null || n[0].equals(pref(c).getString("najbolji", "")) || !nm(c).areNotificationsEnabled()) return;
        nm(c).notify(NAJBOLJI, gradi(c, "Pošalji čestitku radnicima mjeseca", (n[1].isEmpty() ? "" : "Najviše sati: " + n[1] + "\n") + (n[2].isEmpty() ? "" : "Najveća zarada: " + n[2] + "\n") + "Dodirni i pošalji im sliku na Viber ili WhatsApp.").setContentIntent(otvori(c, 15, "naj")).build());
        pref(c).edit().putString("najbolji", n[0]).apply();
    }

    /** Ko je nasuo više goriva nego što je predviđeno; računa app.js. Prazan naslov uklanja obavještenje, a bez novo se samo tiho mijenja ono koje još stoji.
        Vraća false ako obavještenja nisu uključena ili dozvoljena, pa se javi kasnije. */
    static boolean gorivo(Context c, String naslov, String tekst, boolean novo) {
        if (naslov.isEmpty()) { nm(c).cancel(GORIVO); return true; }
        if (iskljuceno(c, GORIVO)) { nm(c).cancel(GORIVO); return false; }
        if (!ukljucen(c) || odmor(c) || !nm(c).areNotificationsEnabled()) return false;
        boolean stoji = false;
        for (StatusBarNotification s : nm(c).getActiveNotifications()) if (s.getId() == GORIVO) stoji = true;
        if (novo || stoji) nm(c).notify(GORIVO, gradi(c, naslov, tekst).setOnlyAlertOnce(!novo).setContentIntent(otvori(c, 12, "gorivo")).build());
        return true;
    }

    /** Gorivo stiglo s drugog telefona: za svako sipanje posebno obavještenje. l = [{id, naslov, tekst}], piše ga javiSipanja() u app.js. */
    static void sipanja(Context c, String l) { javi(c, l, SIPANJE, 14, "sipanje"); }
    /** Šta je betonara javila: pregledala, prihvatila, ne može, mikser je krenuo. Piše ga primiBeton() u beton.js. */
    static void beton(Context c, String l) { javi(c, l, BETON, 24, "beton"); }

    private static void javi(Context c, String l, int vrsta, int kod, String otvara) {
        if (!ukljucen(c) || odmor(c) || iskljuceno(c, vrsta)) return;
        try {
            JSONArray a = new JSONArray(l);
            for (int i = 0; i < a.length(); i++) {
                JSONObject o = a.getJSONObject(i);
                nm(c).notify(o.getString("id"), vrsta, gradi(c, o.getString("naslov"), o.getString("tekst")).setContentIntent(otvori(c, kod, otvara)).build());
            }
        } catch (JSONException e) { /* piše ga ista verzija app.js */ }
    }

    /** Jedno obavještenje za sve nezavršene; svaki sat zamijeni prethodno. */
    private static void zadaci(Context c, boolean tiho) {
        if (iskljuceno(c, ZADACI)) return;
        List<String> l = zadaci(podaci(c));
        if (l.isEmpty()) { nm(c).cancel(ZADACI); return; }
        StringBuilder t = new StringBuilder();
        for (int i = 0; i < l.size() && i < 6; i++) t.append(i == 0 ? "" : "\n").append("○ ").append(l.get(i));
        if (l.size() > 6) t.append("\n… i još ").append(l.size() - 6);
        nm(c).notify(ZADACI, gradi(c, "TO DO, nezavršeno: " + l.size(), t.toString()).setOnlyAlertOnce(tiho).setContentIntent(otvori(c, 9, "zadaci")).build());
    }

    static void sati(Context c) {
        if (iskljuceno(c, SATI)) return;
        PendingIntent kasnije = PendingIntent.getBroadcast(c, 5, new Intent(c, Podsjetnik.class).setAction(KASNIJE), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        nm(c).notify(SATI, gradi(c, "Upiši sate za danas", "Ko još radi, upiši ga kad završi.")
            .setContentIntent(otvori(c, 1, "dan")).addAction(new Notification.Action.Builder(null, "Podsjeti za 2 sata", kasnije).build()).build());
    }

    static void upisi(Context c, int termin) {
        if (iskljuceno(c, UPISI)) return;
        PendingIntent preskoci = PendingIntent.getBroadcast(c, 2, new Intent(c, Podsjetnik.class).setAction(PRESKOCI), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        nm(c).notify(UPISI, gradi(c, termin == 0 ? "Upiši ko je danas na poslu" : "Još nije upisano ko je na poslu",
                termin == 0 ? "Poslije toga stiže broj doručaka za kuhinju." : "Upiši radnike, pa javi broj doručaka u kuhinju.")
            .setContentIntent(otvori(c, 1, "dan")).addAction(new Notification.Action.Builder(null, "Danas se ne radi", preskoci).build()).build());
    }

    static void obroci(Context c, int n, boolean tiho) {
        Calendar d = Calendar.getInstance();
        nm(c).cancel(UPISI);
        int k = komada(podaci(c), d, "obroci", n);
        nm(c).notify(OBROCI, gradi(c, "Javi broj doručaka: " + k, "Dodirni, upiši koliko je posnih i u restoranu, pa otvori Viber.").setOnlyAlertOnce(tiho)
            .setContentIntent(otvori(c, 3, "obroci")).build());
        pref(c).edit().putString("poslanoDan", datum(d)).putInt("poslanoBroj", k).apply();
    }

    /** Poslije svake izmjene: obavještenje koje još stoji mora imati tačan broj. */
    static void osvjezi(Context c) {
        int[] m = minute(podaci(c));
        if (!(m[0] + "," + m[1] + "," + m[VECE]).equals(pref(c).getString("vremena", ""))) zakazi(c); // promijenjeno u podešavanjima ili vraćeno iz kopije
        if (odmor(c)) utisaj(c);
        if (neradni(podaci(c), Calendar.getInstance())) nm(c).cancel(UPISI);
        for (StatusBarNotification s : nm(c).getActiveNotifications()) {
            if (iskljuceno(c, s.getId())) { nm(c).cancel(s.getTag(), s.getId()); continue; } // upravo isključeno u podešavanjima
            if (s.getId() == REGISTRACIJA) {
                boolean stoji = false;
                for (String[] v : registracije(podaci(c), Calendar.getInstance())) stoji |= v[0].equals(s.getTag()) && nivo(Long.parseLong(v[3])) != null;
                if (!stoji) nm(c).cancel(s.getTag(), REGISTRACIJA);
                continue;
            }
            if (s.getId() == FAKTURA) { // plaćena, obrisana ili je ponovo poslana poruka
                boolean stoji = false;
                for (String[] f : fakture(podaci(c), Calendar.getInstance())) stoji |= f[0].equals(s.getTag());
                if (!stoji) nm(c).cancel(s.getTag(), FAKTURA);
                continue;
            }
            if (s.getId() == KVAR) { // popravljen, obrisan ili je poruka ponovo poslana
                boolean stoji = false;
                for (String[] q : kvarovi(podaci(c), Calendar.getInstance())) stoji |= q[0].equals(s.getTag());
                if (!stoji) nm(c).cancel(s.getTag(), KVAR);
                continue;
            }
            if (s.getId() == HTZ) {
                List<String[]> l = new ArrayList<>();
                for (String[] r : htz(podaci(c), Calendar.getInstance())) if (Arrays.asList(s.getTag().split(",")).contains(r[0])) l.add(r);
                if (!l.isEmpty()) {
                    // Android odbacuje prečeste izmjene, pa se mijenja samo ako je tekst drugačiji
                    if (!tekstHtz(l)[1].contentEquals(String.valueOf(s.getNotification().extras.getCharSequence(Notification.EXTRA_TEXT)))) javiHtz(c, s.getTag(), l, true);
                    continue;
                }
                // Ako je radnik skinut sa spiska ili mu je datum upisan greškom, pa se to vrati, treba opet javiti
                nm(c).cancel(s.getTag(), HTZ);
                SharedPreferences.Editor e = pref(c).edit();
                for (String r : s.getTag().split(",")) e.remove("htz_" + r);
                e.apply();
                continue;
            }
            if (s.getId() == CISTERNA) {
                String[] x = cisterna(podaci(c), Calendar.getInstance());
                if (x == null || !(x[1] + ":" + x[0]).equals(pref(c).getString("cisterna", ""))) nm(c).cancel(CISTERNA);
                continue;
            }
            if (s.getId() == MJERENJE) { if (!mjeri(podaci(c), Calendar.getInstance())) nm(c).cancel(MJERENJE); continue; }
            if (s.getId() == VECERE) { vecere(c, true); continue; }
            if (s.getId() == ZADACI) { zadaci(c, true); continue; }
            if (s.getId() == GORIVO || s.getId() == SIPANJE) continue;
            if (s.getId() == DNEVNIK) { if (imaDnevnik(podaci(c), Calendar.getInstance())) nm(c).cancel(DNEVNIK); continue; }
            if (s.getId() == POTVRDA) { if (nepotvrdjeni(podaci(c), Calendar.getInstance()) == 0) nm(c).cancel(POTVRDA); continue; }
            if (s.getId() == PRAZNIK) { if (praznik(podaci(c), Calendar.getInstance(), false) == null) nm(c).cancel(PRAZNIK); continue; }
            if (s.getId() == PLATE) { if (neplaceni(podaci(c), Calendar.getInstance()).isEmpty()) nm(c).cancel(PLATE); continue; }
            if (s.getId() == NAJBOLJI) { if (najbolji(podaci(c), Calendar.getInstance()) == null) nm(c).cancel(NAJBOLJI); continue; }
            int[] p = danas(c);
            int n = p[0];
            if (s.getId() == SATI && p[1] == 0) nm(c).cancel(SATI);
            if (s.getId() == UPISI && n > 0) nm(c).cancel(UPISI);
            if (s.getId() == OBROCI && n > 0 && n == p[2]) nm(c).cancel(OBROCI);
            else if (s.getId() == OBROCI && (n == 0 || komada(podaci(c), Calendar.getInstance(), "obroci", n) != poslano(c))) { if (n > 0) obroci(c, n, true); else { nm(c).cancel(OBROCI); pref(c).edit().remove("poslanoDan").apply(); } }
        }
    }

    /** Viber s upisanom porukom; ako ga nema, izbor drugih aplikacija. */
    static Intent viber(Context c, String tekst) {
        Intent i = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, tekst);
        Intent v = new Intent(i).setPackage(VIBER);
        return (v.resolveActivity(c.getPackageManager()) != null ? v : Intent.createChooser(i, "Pošalji poruku")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    }

    /** Razgovor s jednim brojem (+387...). Starije verzije Vibera ne upišu poruku same, zato je i kopirana. */
    static Intent viberBroj(String broj, String tekst) {
        return new Intent(Intent.ACTION_VIEW, Uri.parse("viber://chat?number=" + Uri.encode(broj) + "&draft=" + Uri.encode(tekst))).setPackage(VIBER).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    }

    static Intent postavke(Context c) {
        return new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, c.getPackageName());
    }
}
