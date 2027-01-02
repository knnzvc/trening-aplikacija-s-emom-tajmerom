package app.metar;

import java.util.*;

/** Smiruje tačku u koju gleda nišan. Koordinate su u metrima, vrijeme u sekundama.
    Za prikaz: filter koji je miran dok telefon miruje, a prati bez kašnjenja kad se telefon pomjera (One Euro).
    Za oznaku: medijana zadnjih uzoraka, pa je ne pokvari ni jedan loš kadar ni trzaj od dodira na dugme. */
class Smirivac {
    static final int PROZOR = 12;
    static final float NAJMANJE = .8f, BRZINA = 40f, MIR = .08f; // MIR: sporije od ovoga (m/s) je drhtanje ruke, ne pomjeranje
    private final ArrayDeque<float[]> uzorci = new ArrayDeque<>();
    private float[] x, v;
    private double zadnji;

    void ponovo() { uzorci.clear(); x = v = null; }

    void dodaj(double t, float[] p) {
        float dt = (float) (t - zadnji);
        if (x != null && (dt <= 0 || dt > .5f)) { if (dt <= 0) return; ponovo(); }
        zadnji = t;
        uzorci.add(p.clone());
        if (uzorci.size() > PROZOR) uzorci.remove();
        p = zadnjaTri(); // jedan loš kadar se ni ne vidi
        if (x == null) { x = p.clone(); v = new float[3]; return; }
        float kv = udio(1f, dt), brzina = 0;
        for (int i = 0; i < 3; i++) { v[i] += kv * ((p[i] - x[i]) / dt - v[i]); brzina += v[i] * v[i]; }
        float k = udio(NAJMANJE + BRZINA * Math.max(0, (float) Math.sqrt(brzina) - MIR), dt);
        for (int i = 0; i < 3; i++) x[i] += k * (p[i] - x[i]);
    }
    private static float udio(float hz, float dt) { float r = 2 * (float) Math.PI * hz * dt; return r / (r + 1); }

    /** Tačka za prikaz, ili null dok nema uzoraka. */
    float[] tacka() { return x == null ? null : x.clone(); }

    float[] medijana() { return medijana(uzorci); }
    private float[] zadnjaTri() {
        List<float[]> l = new ArrayList<>(uzorci);
        return medijana(l.subList(Math.max(0, l.size() - 3), l.size()));
    }
    private static float[] medijana(Collection<float[]> t) {
        float[] m = new float[3], r = new float[t.size()];
        for (int i = 0; i < 3; i++) { int n = 0; for (float[] u : t) r[n++] = u[i]; Arrays.sort(r); m[i] = (r[(n - 1) / 2] + r[n / 2]) / 2; }
        return m;
    }

    /** Da li je nišan dovoljno dugo na istom mjestu: devet od deset uzoraka blizu medijane. */
    boolean miran(float daljina) {
        if (uzorci.size() < PROZOR) return false;
        float[] m = medijana();
        float prag = Math.max(.005f, .008f * daljina);
        int van = 0;
        for (float[] u : uzorci) if (razmak(u, m) > prag) van++;
        return van <= PROZOR / 10;
    }

    static float razmak(float[] a, float[] b) { float x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2]; return (float) Math.sqrt(x * x + y * y + z * z); }

    /** Broj na ekranu se mijenja tek kad mjera jasno pređe na sljedeći, da ne treperi između dva. */
    static float ljepljivo(float prikazano, float m) {
        float korak = m < .5f ? .005f : .01f;
        return prikazano >= 0 && Math.abs(m - prikazano) < .95f * korak ? prikazano : Math.round(m / korak) * korak;
    }
}
