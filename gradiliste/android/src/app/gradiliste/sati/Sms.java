package app.gradiliste.sati;

import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.telephony.SmsManager;
import java.util.*;
import org.json.*;

/**
 * Zadnji dan u mjesecu u 12:00 svakom radniku iz spiska za taj mjesec, koji ima broj, šalje SMS da javi radne sate.
 * Uključuje se u kartici •••. Broj se zapiše prije slanja, pa niko ne može dobiti istu poruku dvaput u mjesecu;
 * ponavlja se samo kad telefon sigurno nije poslao (nema mreže). Pokušava na svaki termin podsjetnika od 12:00 do 20:00.
 */
public class Sms extends BroadcastReceiver {
    static final int OBAVJESTENJE = 9, NAJVISE = 25; // Android pita korisnika kad aplikacija pošalje više od 30 za pola sata
    static final String[] MJESEC = { "januar", "februar", "mart", "april", "maj", "juni", "juli", "august", "septembar", "oktobar", "novembar", "decembar" };

    /* ---- Računanje, bez Androida ---- */

    static boolean vrijeme(Calendar c) {
        int h = c.get(Calendar.HOUR_OF_DAY);
        return c.get(Calendar.DAY_OF_MONTH) == c.getActualMaximum(Calendar.DAY_OF_MONTH) && h >= 12 && h < 20;
    }

    static String poruka(Calendar c) { return "Pošalji broj radnih sati za " + MJESEC[c.get(Calendar.MONTH)]; }
    static String mjesec(Calendar c) { return String.format(Locale.US, "%04d-%02d", c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1); }
    static String cist(String broj) { return broj.replaceAll("[^\\d+]", ""); }

    /** {ime, broj} za svakoga ko je u spisku za taj mjesec i ima broj; isti broj samo jednom. */
    static List<String[]> primaoci(String podaci, Calendar c) {
        List<String[]> l = new ArrayList<>();
        try {
            JSONObject s = new JSONObject(podaci), m = s.getJSONObject("mjeseci").optJSONObject(mjesec(c)), sp = m == null ? null : m.optJSONObject("spisak");
            JSONArray a = s.optJSONArray("radnici");
            Set<String> bilo = new HashSet<>();
            for (int i = 0; sp != null && a != null && i < a.length(); i++) {
                JSONObject r = a.getJSONObject(i);
                String b = cist(r.optString("tel"));
                if (sp.has(r.getString("id")) && b.replace("+", "").length() >= 6 && bilo.add(b)) l.add(new String[] { r.optString("ime"), b });
            }
        } catch (JSONException e) { /* nema podataka */ }
        return l;
    }

    /* ---- Android ---- */

    private static SharedPreferences pref(Context c) { return c.getSharedPreferences("sms", Context.MODE_PRIVATE); }
    static boolean ukljucen(Context c) { return pref(c).getBoolean("ukljucen", false); }
    static boolean dozvola(Context c) { return c.checkSelfPermission("android.permission.SEND_SMS") == PackageManager.PERMISSION_GRANTED; }
    static void ukljuci(Context c, boolean on) { pref(c).edit().putBoolean("ukljucen", on).commit(); Podsjetnik.zakazi(c); }
    private static Set<String> skup(Context c, String k) { return new TreeSet<>(pref(c).getStringSet(k, new HashSet<String>())); }

    static void mozda(Context c, String podaci) {
        Calendar sad = Calendar.getInstance();
        if (!ukljucen(c) || !vrijeme(sad)) return;
        List<String[]> l = primaoci(podaci, sad);
        String m = mjesec(sad);
        if (!m.equals(pref(c).getString("mjesec", ""))) pref(c).edit().putString("mjesec", m).remove("poslano").remove("ok").remove("ne").remove("javljeno").commit();
        if (l.isEmpty()) return;
        if (!dozvola(c)) {
            if (!pref(c).getBoolean("javljeno", false)) obavijesti(c, "SMS radnicima nije poslan", "Telefon ne dozvoljava slanje SMS poruka. Dodirni i uključi ponovo.");
            pref(c).edit().putBoolean("javljeno", true).commit();
            return;
        }
        Set<String> poslano = skup(c, "poslano");
        int n = 0;
        for (String[] r : l) {
            if (n == NAJVISE) break;
            if (!poslano.add(r[1])) continue;
            if (!pref(c).edit().putStringSet("poslano", new HashSet<>(poslano)).commit()) return; // bez zapisa nema slanja
            posalji(c, r[0], r[1], poruka(sad), m);
            n++;
        }
    }

    /** Prazan mjesec = probna poruka. */
    static void posalji(Context c, String ime, String broj, String tekst, String mjesec) {
        Intent i = new Intent(c, Sms.class).setData(Uri.fromParts("sms", mjesec + "/" + broj, null)).putExtra("ime", ime).putExtra("broj", broj).putExtra("mjesec", mjesec);
        try {
            SmsManager s = Build.VERSION.SDK_INT >= 31 ? c.getSystemService(SmsManager.class) : SmsManager.getDefault();
            s.sendTextMessage(broj, null, tekst, PendingIntent.getBroadcast(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE), null);
        } catch (RuntimeException e) { ishod(c, i, false, false); }
    }

    @Override public void onReceive(Context c, Intent i) {
        int k = getResultCode();
        ishod(c, i, k == Activity.RESULT_OK, k == SmsManager.RESULT_ERROR_NO_SERVICE || k == SmsManager.RESULT_ERROR_RADIO_OFF);
    }

    private static void ishod(Context c, Intent i, boolean ok, boolean ponovo) {
        String m = i.getStringExtra("mjesec"), ime = i.getStringExtra("ime"), broj = i.getStringExtra("broj");
        if (m.isEmpty()) {
            obavijesti(c, ok ? "Probni SMS je poslan" : "Probni SMS nije poslan", ok ? "Provjeri je li stigao na " + broj + "." : "Provjeri kredit i mrežu, i da je u postavkama telefona izabrana SIM kartica za SMS.");
            return;
        }
        if (!m.equals(pref(c).getString("mjesec", ""))) return;
        Set<String> da = skup(c, "ok"), ne = skup(c, "ne"), poslano = skup(c, "poslano");
        if (ok) { da.add(ime); ne.remove(ime); } else ne.add(ime);
        if (ponovo) poslano.remove(broj);
        pref(c).edit().putStringSet("ok", da).putStringSet("ne", ne).putStringSet("poslano", poslano).commit();
        obavijesti(c, "SMS radnicima, poslano: " + da.size() + (ne.isEmpty() ? "" : ", nije: " + ne.size()),
            ne.isEmpty() ? "Radnici su dobili poruku da pošalju broj radnih sati." : "Nije poslano: " + String.join(", ", ne) + ". Provjeri kredit i mrežu, pa im javi sam.");
    }

    private static void obavijesti(Context c, String naslov, String tekst) {
        Podsjetnik.nm(c).notify(OBAVJESTENJE, Podsjetnik.gradi(c, naslov, tekst).setOnlyAlertOnce(true).setContentIntent(Podsjetnik.otvori(c, 11, "sms")).build());
    }
}
