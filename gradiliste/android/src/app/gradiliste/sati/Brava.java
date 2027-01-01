package app.gradiliste.sati;

import android.content.Context;
import android.content.SharedPreferences;
import java.io.*;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Arrays;
import javax.crypto.*;
import javax.crypto.spec.*;

/** Kopija zaključana lozinkom. Fajl: GRADKOP1, broj krugova (4), so lozinke (16), so fajla (16), pa dijelovi: dužina (4; najviši bit = zadnji dio) i AES-GCM.
    Ključ fajla je HMAC(ključ iz lozinke, so fajla), a broj dijela je nonce, pa se dio ne može izbaciti, zamijeniti ni odsjeći a da se ne primijeti. */
final class Brava {
    static final byte[] ZNAK = { 'G', 'R', 'A', 'D', 'K', 'O', 'P', '1' };
    static final int KRUGOVA = 210000;
    private static final int DIO = 1 << 18, ZADNJI = 1 << 31;
    /** Lozinka ne otvara ovu kopiju; ne razlikuje se od oštećenog početka fajla. */
    static final class Pogresna extends IOException { Pogresna() { super("lozinka"); } }

    private Brava() {}

    static byte[] slucajno() { byte[] b = new byte[16]; new SecureRandom().nextBytes(b); return b; }

    static byte[] kljuc(String lozinka, byte[] so, int krugova) throws IOException {
        try { return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(new PBEKeySpec(lozinka.toCharArray(), so, krugova, 256)).getEncoded(); }
        catch (GeneralSecurityException e) { throw new IOException(e); }
    }

    private static Cipher sifra(int smjer, byte[] kljuc, byte[] soFajla, int redni, int duz) throws GeneralSecurityException {
        Mac m = Mac.getInstance("HmacSHA256");
        m.init(new SecretKeySpec(kljuc, "HmacSHA256"));
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(smjer, new SecretKeySpec(m.doFinal(soFajla), "AES"), new GCMParameterSpec(128, java.nio.ByteBuffer.allocate(12).putInt(redni).array()));
        c.updateAAD(java.nio.ByteBuffer.allocate(4).putInt(duz).array());
        return c;
    }

    static void zakljucaj(InputStream in, OutputStream out, byte[] kljuc, byte[] so, int krugova) throws IOException {
        DataOutputStream o = new DataOutputStream(out);
        byte[] soFajla = slucajno(), b = new byte[DIO];
        o.write(ZNAK); o.writeInt(krugova); o.write(so); o.write(soFajla);
        try {
            for (int i = 0, n = puni(in, b); ; i++) {
                byte[] iduci = new byte[DIO];
                int m = n < DIO ? 0 : puni(in, iduci), duz = (n + 16) | (m == 0 ? ZADNJI : 0);
                o.writeInt(duz);
                o.write(sifra(Cipher.ENCRYPT_MODE, kljuc, soFajla, i, duz).doFinal(b, 0, n));
                if (m == 0) break;
                b = iduci; n = m;
            }
        } catch (GeneralSecurityException e) { throw new IOException(e); }
        o.flush();
    }

    static boolean zakljucan(File f) {
        byte[] b = new byte[ZNAK.length];
        try (InputStream in = new FileInputStream(f)) { return puni(in, b) == b.length && Arrays.equals(b, ZNAK); } catch (IOException e) { return false; }
    }

    static void otkljucaj(InputStream in, OutputStream out, String lozinka) throws IOException {
        DataInputStream d = new DataInputStream(in);
        byte[] znak = new byte[ZNAK.length], so = new byte[16], soFajla = new byte[16];
        d.readFully(znak);
        int krugova = d.readInt();
        d.readFully(so); d.readFully(soFajla);
        if (!Arrays.equals(znak, ZNAK) || krugova < 1 || krugova > 5000000) throw new IOException("nije kopija");
        byte[] kljuc = kljuc(lozinka, so, krugova);
        for (int i = 0; ; i++) {
            int duz = d.readInt(), n = duz & ~ZADNJI;
            if (n < 16 || n > DIO + 16) throw new IOException("oštećena kopija");
            byte[] b = new byte[n];
            d.readFully(b);
            try { out.write(sifra(Cipher.DECRYPT_MODE, kljuc, soFajla, i, duz).doFinal(b)); }
            catch (GeneralSecurityException e) { if (i == 0) throw new Pogresna(); throw new IOException(e); }
            if ((duz & ZADNJI) != 0) break;
        }
        out.flush();
    }

    private static int puni(InputStream in, byte[] b) throws IOException {
        int k = 0;
        for (int n; k < b.length && (n = in.read(b, k, b.length - k)) > 0; ) k += n;
        return k;
    }

    /* ---- Lozinka izabrana na ovom telefonu: čuva se samo ključ, da automatska kopija može bez pitanja ---- */

    private static SharedPreferences pref(Context c) { return c.getSharedPreferences("brava", Context.MODE_PRIVATE); }
    static boolean ima(Context c) { return !pref(c).getString("kljuc", "").isEmpty(); }

    /** Prazna lozinka = kopije bez lozinke. */
    static void postavi(Context c, String lozinka) throws IOException {
        if (lozinka.isEmpty()) { pref(c).edit().clear().commit(); return; }
        byte[] so = slucajno();
        pref(c).edit().putString("kljuc", hex(kljuc(lozinka, so, KRUGOVA))).putString("so", hex(so)).putInt("krugova", KRUGOVA).commit();
    }

    /** Kopija u fajl, zaključana ako je lozinka postavljena. */
    static void kopija(Context c, String podaci, File out) throws IOException {
        if (!ima(c)) { Kopija.zip(podaci, c.getFilesDir(), out); return; }
        File goli = new File(c.getCacheDir(), out.getName() + "-priprema");
        try {
            Kopija.zip(podaci, c.getFilesDir(), goli);
            try (InputStream in = new FileInputStream(goli); OutputStream o = new BufferedOutputStream(new FileOutputStream(out))) {
                zakljucaj(in, o, bajti(pref(c).getString("kljuc", "")), bajti(pref(c).getString("so", "")), pref(c).getInt("krugova", KRUGOVA));
            }
        } finally { goli.delete(); }
    }

    static String hex(byte[] b) { StringBuilder s = new StringBuilder(); for (byte x : b) s.append(String.format("%02x", x & 255)); return s.toString(); }
    static byte[] bajti(String h) { byte[] b = new byte[h.length() / 2]; for (int i = 0; i < b.length; i++) b[i] = (byte) Integer.parseInt(h.substring(2 * i, 2 * i + 2), 16); return b; }
}
