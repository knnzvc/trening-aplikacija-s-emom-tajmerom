package app.gradiliste.veza;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.util.*;
import java.util.regex.*;
import java.util.zip.*;
import javax.crypto.Cipher;
import javax.crypto.spec.*;
import org.json.*;

/**
 * Put kojim gorivo samo stiže iz aplikacije Гориво u Gradilište: besplatna baza na Google nalogu korisnika (Firebase Realtime Database, REST).
 * Tajna postoji samo na povezanim telefonima; iz nje se računaju mjesto u bazi i ključ, pa je u bazi sve šifrovano. Koriste je obje aplikacije.
 *   /mjesto/spisak = {t, x}            imena radnika i vozila, objavljuje ih Gradilište
 *   /mjesto/gorivo/telefon = {t, x}    svi upisi s tog telefona od prvog dana prošlog mjeseca
 *   /mjesto/v/telefon = t              vrijeme zadnjeg slanja, po kojem se zna ima li nešto novo
 * Aplikacija Бетонара ima svoju tajnu, pa i svoje mjesto s istim rasporedom: spisak su narudžbe betona, a gorivo/telefon odgovori rukovaoca.
 */
public final class Veza {
    /** Korisnik ih jednom zalijepi u bazu: čitati i pisati može samo ko zna cijelo mjesto. Isti tekst je i u app.js. */
    public static final String PRAVILA = "{\"rules\":{\"$k\":{\".read\":\"$k.length == 40\",\".write\":\"$k.length == 40\"}}}";
    private static final int CEKAJ = 15000, NAJVISE = 8 << 20;

    /** kod: 200 i 204 su u redu, 0 = nema interneta, 1 = sadržaj se ne može otključati, ostalo je odgovor baze. */
    public static final class Odgovor {
        public final int kod; public final String tekst;
        public Odgovor(int kod, String tekst) { this.kod = kod; this.tekst = tekst; }
        public boolean ok() { return kod == 200 || kod == 204; }
    }

    private final String mjesto;
    private final SecretKeySpec kljuc;

    public Veza(String baza, String tajna) {
        StringBuilder h = new StringBuilder();
        for (byte b : sazetak("mjesto:" + tajna)) h.append(String.format(Locale.US, "%02x", b));
        mjesto = baza + "/" + h.substring(0, 40);
        kljuc = new SecretKeySpec(sazetak("kljuc:" + tajna), "AES");
    }

    private static byte[] sazetak(String t) {
        try { return MessageDigest.getInstance("SHA-256").digest(t.getBytes(StandardCharsets.UTF_8)); } catch (NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
    }

    /* ---- Šifrovanje. staza ulazi u provjeru, pa se sadržaj s jednog mjesta ne može podmetnuti na drugo. ---- */

    String zakljucaj(String tekst, String staza) {
        try {
            ByteArrayOutputStream g = new ByteArrayOutputStream();
            try (GZIPOutputStream z = new GZIPOutputStream(g)) { z.write(tekst.getBytes(StandardCharsets.UTF_8)); }
            byte[] iv = new byte[12];
            new SecureRandom().nextBytes(iv);
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.ENCRYPT_MODE, kljuc, new GCMParameterSpec(128, iv));
            c.updateAAD(staza.getBytes(StandardCharsets.UTF_8));
            byte[] s = c.doFinal(g.toByteArray()), sve = Arrays.copyOf(iv, 12 + s.length);
            System.arraycopy(s, 0, sve, 12, s.length);
            return Base64.getEncoder().encodeToString(sve);
        } catch (IOException | GeneralSecurityException e) { throw new IllegalStateException(e); }
    }

    String otkljucaj(String x, String staza) throws IOException {
        try {
            byte[] sve = Base64.getDecoder().decode(x);
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.DECRYPT_MODE, kljuc, new GCMParameterSpec(128, sve, 0, 12));
            c.updateAAD(staza.getBytes(StandardCharsets.UTF_8));
            return tekst(new GZIPInputStream(new ByteArrayInputStream(c.doFinal(sve, 12, sve.length - 12))));
        } catch (GeneralSecurityException | IllegalArgumentException e) { throw new IOException("ne može se otključati"); }
    }

    /* ---- Baza ---- */

    private static String tekst(InputStream in) throws IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        byte[] b = new byte[16384];
        for (int n; (n = in.read(b)) > 0; ) { o.write(b, 0, n); if (o.size() > NAJVISE) throw new IOException("preveliko"); }
        return new String(o.toByteArray(), StandardCharsets.UTF_8);
    }

    static Odgovor zahtjev(String metoda, String adresa, String tijelo) {
        try {
            HttpURLConnection c = (HttpURLConnection) new URL(adresa).openConnection();
            c.setConnectTimeout(CEKAJ); c.setReadTimeout(CEKAJ); c.setUseCaches(false);
            if (tijelo != null) {
                c.setDoOutput(true);
                c.setRequestMethod(metoda.equals("PATCH") ? "POST" : metoda);
                if (metoda.equals("PATCH")) c.setRequestProperty("X-HTTP-Method-Override", "PATCH"); // HttpURLConnection ne zna PATCH
                c.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                try (OutputStream o = c.getOutputStream()) { o.write(tijelo.getBytes(StandardCharsets.UTF_8)); }
            }
            int kod = c.getResponseCode();
            try (InputStream in = kod >= 400 ? c.getErrorStream() : c.getInputStream()) { return new Odgovor(kod, in == null ? "" : tekst(in)); }
        } catch (IOException | RuntimeException e) { return new Odgovor(0, ""); }
    }

    private String zapis(String staza, long t, String tekst) { return "{\"t\":" + t + ",\"x\":\"" + zakljucaj(tekst, staza) + "\"}"; }

    /** Otključan sadržaj; prazan tekst ako tu još nema ništa. */
    private Odgovor uzmi(String staza) {
        Odgovor o = zahtjev("GET", mjesto + "/" + staza + ".json", null);
        if (!o.ok()) return o;
        try { return new Odgovor(200, o.tekst.trim().equals("null") ? "" : otkljucaj(new JSONObject(o.tekst).getString("x"), staza)); } catch (IOException | JSONException e) { return new Odgovor(1, ""); }
    }

    private Odgovor izmijeni(String tijelo) { return zahtjev("PATCH", mjesto + ".json?print=silent", tijelo); }

    public Odgovor objaviSpisak(String tekst, long t) { return izmijeni("{\"spisak\":" + zapis("spisak", t, tekst) + "}"); }
    public Odgovor spisak() { return uzmi("spisak"); }

    /** Upisi i njihovo vrijeme idu jednim zahtjevom: ili oboje ili ništa. */
    public Odgovor posalji(String telefon, long t, String tekst) {
        String staza = "gorivo/" + telefon;
        return izmijeni("{\"" + staza + "\":" + zapis(staza, t, tekst) + ",\"v/" + telefon + "\":" + t + "}");
    }

    /** Vrijeme zadnjeg slanja s jednog telefona, 0 ako ga nema u bazi; tekst je broj. */
    public Odgovor vrijeme(String telefon) {
        Odgovor o = zahtjev("GET", mjesto + "/v/" + telefon + ".json", null);
        return o.ok() ? new Odgovor(200, o.tekst.trim().matches("\\d{1,15}") ? o.tekst.trim() : "0") : o;
    }

    /** Sve što je stiglo poslije poznatog {telefon: vrijeme}: {telefon: {t, tekst}}. Ono što se ne može otključati se preskače. */
    public Odgovor novo(JSONObject poznato) {
        Odgovor o = zahtjev("GET", mjesto + "/v.json", null);
        if (!o.ok()) return o;
        try {
            JSONObject r = new JSONObject();
            if (o.tekst.trim().equals("null")) return new Odgovor(200, "{}");
            JSONObject v = new JSONObject(o.tekst);
            for (Iterator<String> i = v.keys(); i.hasNext(); ) {
                String tel = i.next();
                long t = v.optLong(tel);
                if (!tel.matches("\\w{1,40}") || t <= poznato.optLong(tel)) continue;
                Odgovor g = uzmi("gorivo/" + tel);
                if (!g.ok() && g.kod != 1) return g;
                if (g.ok() && !g.tekst.isEmpty()) r.put(tel, new JSONObject().put("t", t).put("tekst", g.tekst));
            }
            return new Odgovor(200, r.toString());
        } catch (JSONException e) { return new Odgovor(1, ""); }
    }

    /** Briše sve iz baze i ostavlja samo poruku za druge telefone da je veza prekinuta. */
    public Odgovor prekini(String poruka, long t) { return zahtjev("PUT", mjesto + ".json?print=silent", "{\"spisak\":" + zapis("spisak", t, poruka) + "}"); }

    /* ---- Povezivanje ---- */

    static final String GOOGLE = "https://[a-z0-9-]+(\\.[a-z0-9-]+)?\\.(firebaseio\\.com|firebasedatabase\\.app)";
    public static boolean ispravna(String baza) { return baza.matches(GOOGLE); }

    /** Adrese koje treba probati za ono što je korisnik zalijepio: adresa baze, adresa stranice iz pretraživača ili naziv projekta. Bez dodatka od pet znakova, koji Firebase sam doda, to može biti i tuđi projekat. */
    static List<String> adrese(String unos) {
        Matcher m = Pattern.compile(GOOGLE).matcher(unos.trim());
        if (m.find()) return Collections.singletonList(m.group());
        Set<String> imena = new LinkedHashSet<>();
        m = Pattern.compile("/database/([a-z0-9-]{4,})(/|$)").matcher(unos);
        if (m.find() && !m.group(1).equals("rtdb")) imena.add(m.group(1));
        m = Pattern.compile("/project/([a-z0-9-]{4,})").matcher(unos);
        String naziv = m.find() ? m.group(1) : unos.trim().matches("[a-z0-9-]+-[a-z0-9]{5}(-default-rtdb)?") ? unos.trim() : null;
        if (naziv != null) { imena.add(naziv.endsWith("-default-rtdb") ? naziv : naziv + "-default-rtdb"); imena.add(naziv); }
        List<String> l = new ArrayList<>();
        for (String i : imena) for (String kraj : new String[] { ".europe-west1.firebasedatabase.app", ".firebaseio.com", ".asia-southeast1.firebasedatabase.app" }) l.add("https://" + i + kraj);
        return l;
    }

    /** {ishod, adresa}; ishod: ok, internet, adresa (nije prepoznata ili takve baze nema), pravila (nisu zalijepljena), otvorena (pravila iz probnog načina) ili kod odgovora. */
    public static String[] provjeri(String unos, String tajna) { return provjeri(adrese(unos), tajna); }

    static String[] provjeri(List<String> adrese, String tajna) {
        for (String a : adrese) {
            Odgovor o = zahtjev("GET", a + "/.json?shallow=true", null);
            Matcher prava = Pattern.compile("\"correctUrl\"\\s*:\\s*\"(" + GOOGLE + ")").matcher(o.tekst); // baza je u drugoj regiji
            if (prava.find()) { a = prava.group(1); o = zahtjev("GET", a + "/.json?shallow=true", null); }
            if (o.kod == 0) return new String[] { "internet", "" };
            if (o.kod == 404) continue;
            if (o.kod == 200) return new String[] { "otvorena", a };
            Veza v = new Veza(a, tajna);
            Odgovor p = v.izmijeni("{\"proba\":1}"), c = p.ok() ? zahtjev("GET", v.mjesto + "/proba.json", null) : p;
            if (p.ok()) v.izmijeni("{\"proba\":null}");
            return new String[] { c.ok() && c.tekst.trim().equals("1") ? "ok" : c.kod == 0 ? "internet" : c.kod == 401 || c.kod == 403 ? "pravila" : String.valueOf(c.kod), a };
        }
        return new String[] { "adresa", "" };
    }
}
