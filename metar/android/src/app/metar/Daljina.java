package app.metar;

import java.util.*;

/** Račun za daljinomjer. Do BLIZU metara daljinu daje ARCore; dalje se isto mjesto gađa s dva stajališta, pa se daljina dobije iz presjeka dva pravca. */
class Daljina {
    static final float BLIZU = 8, PRACENJE = .003f; // rad: koliko ARCore pogriješi pravac poslije par koraka

    float metara, greska, promasaj;
    boolean valja;

    /** Jedan dodir: medijana udaljenosti iz više kadrova. valja = false kad podloga nije nađena, ili je predaleko ili previše nemirna. */
    static Daljina izbliza(List<Float> d, int kadrova) {
        Daljina r = new Daljina();
        if (d.size() * 2 < kadrova || d.isEmpty()) return r;
        List<Float> s = new ArrayList<>(d);
        Collections.sort(s);
        r.metara = s.get(s.size() / 2);
        float raspon = s.get(s.size() * 3 / 4) - s.get(s.size() / 4);
        r.greska = Math.max(.02f, (r.metara < 3 ? .03f : .06f) * r.metara) + raspon;
        r.valja = r.metara <= BLIZU && raspon < .08f * r.metara + .02f;
        return r;
    }

    /** Dva dodira: pravci a i b (jedinični) iz stajališta oa i ob; sa i sb je greška svakog pravca u radijanima. Daljina je od drugog stajališta. */
    static Daljina izDva(float[] oa, float[] a, float sa, float[] ob, float[] b, float sb) {
        Daljina r = new Daljina();
        double ab = 0, aw = 0, bw = 0;
        double[] w = new double[3];
        for (int i = 0; i < 3; i++) { w[i] = (double) oa[i] - ob[i]; ab += (double) a[i] * b[i]; aw += a[i] * w[i]; bw += b[i] * w[i]; }
        double n = 1 - ab * ab; // kvadrat sinusa ugla između pravaca
        if (n < 1e-7) return r;
        double ta = (ab * bw - aw) / n, tb = (bw - ab * aw) / n;
        if (ta <= 0 || tb <= 0) return r;
        double m = 0;
        for (int i = 0; i < 3; i++) { double x = w[i] + a[i] * ta - b[i] * tb; m += x * x; }
        r.metara = (float) tb;
        r.promasaj = (float) Math.sqrt(m);
        r.greska = (float) (tb * (2 * Math.hypot(sa, sb) / Math.sqrt(n) + .02)); // oko 95 %
        r.valja = r.greska < .4f * r.metara;
        return r;
    }
    /** Pravci se ne sijeku ni približno: drugi dodir nije na istom mjestu. */
    boolean drugoMjesto(float sa, float sb) { return promasaj > 4 * Math.hypot(sa, sb) * metara + .05f; }

    /** Pravac kroz tačku ekrana u koordinatama kamere; p je projekcija bez zuma, nx i ny od -1 do 1. */
    static float[] pravac(float[] p, float zum, float nx, float ny) {
        float x = (nx / zum + p[8]) / p[0], y = (ny / zum + p[9]) / p[5], L = (float) Math.sqrt(x * x + y * y + 1);
        return new float[] { x / L, y / L, -1 / L };
    }

    static String pise(float m) {
        return m < 3 ? Uzivo.pise(m) : m < 30 ? String.format(Locale.ROOT, "%.1f m", m).replace('.', ',') : Math.round(m) + " m";
    }
}
