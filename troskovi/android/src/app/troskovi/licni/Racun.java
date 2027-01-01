package app.troskovi.licni;

import java.time.*;
import java.util.*;
import org.json.*;

/** Čisto računanje za jutarnje obavještenje, bez Androida. Oblik podataka je opisan na početku app.js. */
final class Racun {
    private Racun() {}
    /** Kad telefon ujutro nije radio, obavještenje stiže najkasnije ovoliko sati poslije podešenog vremena. */
    static final int KASNI = 4;
    private static final String[] MJ = { "januaru", "februaru", "martu", "aprilu", "maju", "junu", "julu", "avgustu", "septembru", "oktobru", "novembru", "decembru" };

    static String iznos(long n, String v) {
        long a = Math.abs(n);
        return (n < 0 ? "−" : "") + String.valueOf(a / 100).replaceAll("\\B(?=(\\d{3})+$)", ".") + "," + (a % 100 < 10 ? "0" : "") + a % 100 + " " + v;
    }

    static LocalTime vrijeme(JSONObject s) throws JSONException {
        JSONObject j = s.getJSONObject("jutro");
        return j.getBoolean("on") ? LocalTime.parse(j.getString("u")) : null;
    }

    /** Da li sad treba prikazati obavještenje; zadnji = datum kad je zadnji put prikazano. */
    static boolean treba(LocalTime u, LocalDateTime sad, String zadnji) {
        LocalDateTime t = sad.toLocalDate().atTime(u);
        return !sad.isBefore(t) && sad.isBefore(t.plusHours(KASNI)) && !sad.toLocalDate().toString().equals(zadnji);
    }

    static LocalDateTime sljedeci(LocalTime u, LocalDateTime sad) {
        LocalDateTime t = sad.toLocalDate().atTime(u);
        return t.isAfter(sad) ? t : t.plusDays(1);
    }

    /** Podsjetnik na puni sat: { od, do } uključivo, ili null ako je isključen. Podaci starijih verzija nemaju "sat", pa važi 8 do 22 kao u app.js. */
    static int[] sati(JSONObject s) throws JSONException {
        JSONObject o = s.optJSONObject("sat");
        if (o == null) return new int[] { 8, 22 };
        return o.getBoolean("on") ? new int[] { o.getInt("od"), o.getInt("do") } : null;
    }

    /** Raspon može preći ponoć, npr. od 20 do 2. */
    static boolean uRasponu(int[] r, int h) { return r[0] <= r[1] ? h >= r[0] && h <= r[1] : h >= r[0] || h <= r[1]; }

    static LocalDateTime sljedeciSat(int[] r, LocalDateTime sad) {
        LocalDateTime t = sad.withMinute(0).withSecond(0).withNano(0).plusHours(1);
        while (!uRasponu(r, t.getHour())) t = t.plusHours(1);
        return t;
    }

    static final int MINUTA = 10;
    /** Oznaka punog sata za koji sad treba podsjetnik, ili null; zakašnjeli se preskače jer bi već bio povučen. */
    static String satZa(int[] r, LocalDateTime sad, String zadnji) {
        String k = sad.toString().substring(0, 13);
        return r != null && uRasponu(r, sad.getHour()) && sad.getMinute() < MINUTA && !k.equals(zadnji) ? k : null;
    }

    /** Ko slavi rođendan na dan danas, osim vlasnika; prazno ako niko. 29. februar se u običnoj godini slavi 28. */
    static String slavi(JSONObject s, LocalDate danas) {
        JSONArray l = s.optJSONArray("rodj");
        StringBuilder x = new StringBuilder();
        for (int i = 0; l != null && i < l.length(); i++) {
            JSONObject r = l.optJSONObject(i);
            String d = r.optString("d");
            if (d.isEmpty() || "ja".equals(r.optString("o"))) continue;
            if (d.equals("02-29") && !danas.isLeapYear()) d = "02-28";
            if (danas.toString().substring(5).equals(d)) x.append(x.length() > 0 ? ", " : "").append(r.optString("ime"));
        }
        return x.toString();
    }

    /** Dopiše u s fiksne troškove čiji je dan došao, a aplikacija od tada nije otvarana. Samo za obavještenje; trajno ih upisuje app.js. */
    static void fiksni(JSONObject s, LocalDate danas) throws JSONException {
        JSONArray l = s.optJSONArray("fix");
        for (int i = 0; l != null && i < l.length(); i++) {
            JSONObject f = l.getJSONObject(i);
            YearMonth m = YearMonth.parse(f.getString("od"));
            if (!f.getString("do").isEmpty()) { YearMonth z = YearMonth.parse(f.getString("do")).plusMonths(1); if (z.isAfter(m)) m = z; }
            for (; ; m = m.plusMonths(1)) {
                LocalDate d = m.atDay(Math.min(f.getInt("dan"), m.lengthOfMonth()));
                if (d.isAfter(danas)) break;
                s.getJSONArray("troskovi").put(new JSONObject().put("d", d.toString()).put("t", f.getString("t")).put("i", f.getLong("i")));
            }
        }
    }

    /** Isto pravilo kao planMj u app.js: zadnjih 5 dana za sljedeći mjesec, prvih 5 za tekući. */
    static String plan(JSONObject s, LocalDate danas) {
        JSONObject od = s.optJSONObject("od"), samo = s.optJSONObject("samo");
        YearMonth k = YearMonth.from(danas), c = YearMonth.from(danas.plusDays(5)).isAfter(k) ? k.plusMonths(1) : danas.getDayOfMonth() <= 5 ? k : null;
        if (c == null || s.optString("plan").compareTo(c.toString()) >= 0) return "";
        for (JSONObject o : new JSONObject[] { od, samo })
            if (o != null) for (java.util.Iterator<String> i = o.keys(); i.hasNext(); ) if (i.next().compareTo(c.toString()) < 0) return "\nDodirni i uskladi novac za " + (c.equals(k) ? "ovaj" : "sljedeći") + " mjesec.";
        return "";
    }

    /** { naslov, tekst } za dan prije datuma danas. */
    static String[] poruka(JSONObject s, LocalDate danas) throws JSONException {
        fiksni(s, danas.minusDays(1));
        String juce = danas.minusDays(1).toString(), mj = juce.substring(0, 7), v = s.getString("valuta");
        final Map<String, Long> poTipu = new HashMap<>();
        long dan = 0, mjesec = 0;
        JSONArray l = s.getJSONArray("troskovi");
        for (int i = 0; i < l.length(); i++) {
            JSONObject t = l.getJSONObject(i);
            String d = t.getString("d"), id = t.getString("t");
            long n = t.getLong("i");
            if (d.startsWith(mj)) mjesec += n;
            if (d.equals(juce)) { dan += n; Long p = poTipu.get(id); poTipu.put(id, (p == null ? 0 : p) + n); }
        }
        Map<String, String> imena = new HashMap<>();
        JSONArray tp = s.getJSONArray("tipovi");
        for (int i = 0; i < tp.length(); i++) imena.put(tp.getJSONObject(i).getString("id"), tp.getJSONObject(i).getString("ime"));
        List<String> ids = new ArrayList<>(poTipu.keySet());
        Collections.sort(ids, new Comparator<String>() { @Override public int compare(String a, String b) { int c = Long.compare(poTipu.get(b), poTipu.get(a)); return c != 0 ? c : a.compareTo(b); } });
        StringBuilder x = new StringBuilder();
        for (String id : ids) x.append(x.length() > 0 ? ", " : "").append(imena.get(id)).append(' ').append(iznos(poTipu.get(id), v));
        if (dan == 0) x.append("Ako nešto nedostaje, dodirni i dopiši.");
        // raspoloživi iznos i ostatak se vide samo uz otisak prsta, pa ih u obavještenju nema
        x.append("\nUkupno u ").append(MJ[Integer.parseInt(mj.substring(5)) - 1]).append(": ").append(iznos(mjesec, v)).append(plan(s, danas));
        return new String[] { dan == 0 ? "Juče nema upisanih troškova" : "Juče potrošeno " + iznos(dan, v), x.toString() };
    }
}
