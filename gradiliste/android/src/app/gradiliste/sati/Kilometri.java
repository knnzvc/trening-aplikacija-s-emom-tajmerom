package app.gradiliste.sati;

import java.util.Calendar;
import java.util.Map;
import java.util.TreeMap;

/** Računa pređeni put iz tačaka GPS-a. Pamti samo zadnju tačku i zbir po danima, nikad kuda se išlo. Bez Androida, da se može provjeriti. */
final class Kilometri {
    static final class Dan { double m; int rupa; }
    /** Po danu: metri i koliko minuta između 5 i 21 h lokacija nije radila. */
    final TreeMap<String, Dan> dani = new TreeMap<>();
    double lat, lon;
    long t, ziv; // vrijeme zadnje tačke; dokle je mjerenje sigurno radilo
    boolean ima, vozi;

    static final double VOZNJA = 2.2; // m/s; sporije je hodanje po gradilištu
    static final long RUPA = 5 * 60000L, PREKID = 15 * 60000L, SAT = 3600000L;

    static String dan(long t) { Calendar c = Calendar.getInstance(); c.setTimeInMillis(t); return String.format(java.util.Locale.ROOT, "%d-%02d-%02d", c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH)); }
    Dan za(long t) { String k = dan(t); Dan d = dani.get(k); if (d == null) { d = new Dan(); dani.put(k, d); } while (dani.size() > 60) dani.pollFirstEntry(); return d; }

    static double razmak(double a, double b, double c, double d) {
        double x = Math.toRadians(c - a), y = Math.toRadians(d - b), h = Math.pow(Math.sin(x / 2), 2) + Math.cos(Math.toRadians(a)) * Math.cos(Math.toRadians(c)) * Math.pow(Math.sin(y / 2), 2);
        return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(h)));
    }

    /** brzina: m/s ili manje od nule kad je GPS ne zna. */
    void tacka(double a, double o, double tacnost, double brzina, long sad) {
        if (tacnost > 60 || (ima && sad <= t)) return;
        if (!ima) { lat = a; lon = o; t = sad; ima = true; za(sad); return; }
        double d = razmak(lat, lon, a, o), s = (sad - t) / 1000.0;
        if (d / s > 70) return; // skok GPS-a
        if (d < Math.max(30, tacnost)) { if (sad - t > RUPA) t = sad - RUPA / 5; return; } // stoji: tačka ostaje, da sitno pomjeranje ne pravi kilometre
        boolean rupa = sad - t > RUPA;
        // tunel ili isključena lokacija: prava linija uvećana, jer put krivuda; a poslije pola dana se ne nagađa
        if (rupa) { if (d > 1000 && sad - t < 18 * SAT) za(sad).m += d * 1.3; }
        else if (vozi || brzina > VOZNJA || (brzina < 0 && d / s > VOZNJA)) za(sad).m += d;
        vozi = brzina < 0 ? d / s > VOZNJA : brzina > VOZNJA;
        lat = a; lon = o; t = sad;
    }

    /** Mjerenje radi u ovom trenutku; duži prekid prije toga upisuje se danima u kojima je bio. */
    void radi(long sad) { if (ziv > 0 && sad - ziv > PREKID) for (Map.Entry<String, Integer> e : prekid(ziv, sad).entrySet()) { Dan d = dani.get(e.getKey()); if (d == null) { d = new Dan(); dani.put(e.getKey(), d); } d.rupa += e.getValue(); } if (sad > ziv) ziv = sad; }

    /** Minuti između 5 i 21 h po danima, najviše 60 dana unazad. */
    static TreeMap<String, Integer> prekid(long od, long sad) {
        TreeMap<String, Integer> r = new TreeMap<>();
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(Math.max(od, sad - 60 * 24 * SAT));
        c.set(Calendar.MINUTE, 0); c.set(Calendar.SECOND, 0); c.set(Calendar.MILLISECOND, 0); c.set(Calendar.HOUR_OF_DAY, 0);
        while (c.getTimeInMillis() < sad) {
            String k = dan(c.getTimeInMillis());
            c.set(Calendar.HOUR_OF_DAY, 5); long a = Math.max(od, c.getTimeInMillis());
            c.set(Calendar.HOUR_OF_DAY, 21); long b = Math.min(sad, c.getTimeInMillis());
            if (b > a) r.put(k, (int) ((b - a) / 60000));
            c.set(Calendar.HOUR_OF_DAY, 0); c.add(Calendar.DAY_OF_MONTH, 1);
        }
        return r;
    }

    String pisi() {
        StringBuilder b = new StringBuilder().append(lat).append(' ').append(lon).append(' ').append(t).append(' ').append(ziv).append(' ').append(ima ? 1 : 0);
        for (Map.Entry<String, Dan> e : dani.entrySet()) b.append('\n').append(e.getKey()).append(' ').append(Math.round(e.getValue().m)).append(' ').append(e.getValue().rupa);
        return b.toString();
    }
    static Kilometri citaj(String s) {
        Kilometri k = new Kilometri();
        try {
            String[] l = s.split("\n"), p = l[0].split(" ");
            k.lat = Double.parseDouble(p[0]); k.lon = Double.parseDouble(p[1]); k.t = Long.parseLong(p[2]); k.ziv = Long.parseLong(p[3]); k.ima = p[4].equals("1");
            for (int i = 1; i < l.length; i++) { String[] q = l[i].split(" "); Dan d = new Dan(); d.m = Double.parseDouble(q[1]); d.rupa = Integer.parseInt(q[2]); k.dani.put(q[0], d); }
            return k;
        } catch (RuntimeException e) { return new Kilometri(); }
    }
}
