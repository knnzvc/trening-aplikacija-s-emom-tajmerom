package app.troskovi.licni;

import android.content.*;
import android.net.Uri;
import android.util.AtomicFile;
import java.io.*;
import java.nio.charset.StandardCharsets;
import org.json.*;

/** Fajl s podacima na telefonu i njegova kopija u fajlu koji je korisnik izabrao (Google Drive). Na internet je šalje aplikacija Drive. */
final class Podaci {
    private Podaci() {}
    static SharedPreferences pref(Context c) { return c.getSharedPreferences("app", Context.MODE_PRIVATE); }
    private static AtomicFile fajl(Context c) { return new AtomicFile(new File(c.getFilesDir(), "troskovi.json")); }

    static synchronized String citaj(Context c) throws IOException {
        AtomicFile f = fajl(c);
        try { return new String(f.readFully(), StandardCharsets.UTF_8); }
        catch (FileNotFoundException e) { if (f.getBaseFile().exists()) throw e; return ""; }
    }

    /** Stari sadržaj ostaje ako upis ne uspije do kraja. */
    static synchronized boolean pisi(Context c, String t) {
        AtomicFile f = fajl(c); FileOutputStream o = null;
        try { o = f.startWrite(); o.write(t.getBytes(StandardCharsets.UTF_8)); f.finishWrite(o); }
        catch (IOException e) { if (o != null) f.failWrite(o); return false; }
        if (!pref(c).getString("uri", "").isEmpty()) pref(c).edit().putLong("ceka", System.nanoTime()).commit();
        return true;
    }

    static boolean cekaKopija(Context c) { return !pref(c).getString("uri", "").isEmpty() && pref(c).getLong("ceka", 0) != 0; }

    static boolean ukljuci(Context c, Uri u) {
        try { c.getContentResolver().takePersistableUriPermission(u, Intent.FLAG_GRANT_WRITE_URI_PERMISSION); } catch (SecurityException e) { return false; }
        iskljuci(c, u.toString());
        pref(c).edit().putString("uri", u.toString()).putLong("ceka", 1).commit();
        return true;
    }

    static void iskljuci(Context c, String osim) {
        String u = pref(c).getString("uri", "");
        if (!u.isEmpty() && !u.equals(osim)) try { c.getContentResolver().releasePersistableUriPermission(Uri.parse(u), Intent.FLAG_GRANT_WRITE_URI_PERMISSION); } catch (SecurityException e) { /* već je nema */ }
        pref(c).edit().remove("uri").remove("ceka").remove("zadnja").remove("greska").commit();
    }

    /** Poziva se samo s pozadinske niti. */
    static void kopiraj(Context c) {
        SharedPreferences p = pref(c);
        String u = p.getString("uri", ""); long ceka = p.getLong("ceka", 0); boolean ok = false;
        try {
            String t = citaj(c);
            if (t.isEmpty()) return;
            try (OutputStream o = c.getContentResolver().openOutputStream(Uri.parse(u), "wt")) { if (o != null) { o.write(t.getBytes(StandardCharsets.UTF_8)); o.flush(); ok = true; } }
        } catch (IOException | RuntimeException e) { ok = false; }
        if (!u.equals(p.getString("uri", ""))) return;
        SharedPreferences.Editor e = p.edit().putBoolean("greska", !ok);
        if (ok) { e.putLong("zadnja", System.currentTimeMillis()); if (p.getLong("ceka", 0) == ceka) e.putLong("ceka", 0); }
        e.commit();
    }

    static String stanje(Context c) {
        SharedPreferences p = pref(c);
        try { return new JSONObject().put("ima", !p.getString("uri", "").isEmpty()).put("zadnja", p.getLong("zadnja", 0)).put("greska", p.getBoolean("greska", false)).toString(); }
        catch (JSONException e) { return "{}"; }
    }
}
