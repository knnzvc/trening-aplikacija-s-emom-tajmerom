package app.trening.emom;

import android.app.*;
import android.content.*;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.provider.ContactsContract;
import android.telephony.SmsManager;
import android.util.Log;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Mir tokom treninga: odbija pozive uz SMS i utišava obavještenja. Stranica javlja da trening traje (ukljuci),
 * a ako se duže ne javi, sve se samo gasi poslije TRAJE, da telefon nikad ne ostane utišan.
 */
final class Mir {
    static final long TRAJE = 60 * 60 * 1000L;
    static final String KRAJ = "app.trening.emom.MIR_KRAJ", POSLANO = "app.trening.emom.SMS", TEKST = "Pozvaću Vas.";
    private static final String TAG = "Mir";
    private Mir() {}

    static SharedPreferences sp(Context c) { return c.getSharedPreferences("mir", Context.MODE_PRIVATE); }
    static boolean ima(Context c, String dozvola) { return c.checkSelfPermission(dozvola) == 0; }
    static boolean uloga(Context c) { return Build.VERSION.SDK_INT >= 29 && c.getSystemService(android.app.role.RoleManager.class).isRoleHeld("android.app.role.CALL_SCREENING"); }
    static NotificationManager nm(Context c) { return c.getSystemService(NotificationManager.class); }

    static boolean aktivan(Context c) { return sp(c).getLong("do", 0) > System.currentTimeMillis(); }
    static boolean odbija(Context c) { return aktivan(c) && sp(c).getBoolean("poz", false); }
    static boolean cekaj(Context c) { return aktivan(c) && sp(c).getBoolean("obav", false); }

    static void ukljuci(Context c) {
        synchronized (Podsjetnik.class) {
            SharedPreferences s = sp(c);
            SharedPreferences.Editor e = s.edit();
            if (!aktivan(c)) e.remove("smsNa");
            long kraj = System.currentTimeMillis() + TRAJE;
            e.putLong("do", kraj).commit();
            alarm(c, kraj);
            // "filter" = stanje koje treba vratiti; kad već postoji, ne diramo ono što je korisnik u međuvremenu promijenio
            if (s.getBoolean("obav", false) && !s.contains("filter") && nm(c).isNotificationPolicyAccessGranted()) {
                int f = nm(c).getCurrentInterruptionFilter();
                if (f == NotificationManager.INTERRUPTION_FILTER_ALL || f == NotificationManager.INTERRUPTION_FILTER_PRIORITY) {
                    s.edit().putInt("filter", f).commit();
                    filter(c, NotificationManager.INTERRUPTION_FILTER_ALARMS);
                }
            }
        }
    }

    static void iskljuci(Context c) {
        synchronized (Podsjetnik.class) {
            SharedPreferences s = sp(c);
            boolean bio = s.contains("do");
            vratiFilter(c);
            s.edit().remove("do").commit();
            alarm(c, 0);
            if (bio) Podsjetnik.obradi(c);
        }
    }

    static void vratiFilter(Context c) {
        SharedPreferences s = sp(c);
        if (!s.contains("filter")) return;
        if (nm(c).getCurrentInterruptionFilter() == NotificationManager.INTERRUPTION_FILTER_ALARMS) filter(c, s.getInt("filter", NotificationManager.INTERRUPTION_FILTER_ALL));
        s.edit().remove("filter").commit();
    }

    /** Poslije isteka ili ponovnog pokretanja telefona. */
    static void provjeri(Context c) {
        long kraj = sp(c).getLong("do", 0);
        if (kraj == 0) return;
        if (aktivan(c)) alarm(c, kraj); else iskljuci(c);
    }

    private static void filter(Context c, int f) {
        try { nm(c).setInterruptionFilter(f); } catch (SecurityException e) { Log.w(TAG, "nema pristupa režimu Ne ometaj", e); }
    }

    private static void alarm(Context c, long at) {
        Podsjetnik.alarm(c, at == 0 ? 0 : at + 500, PendingIntent.getBroadcast(c, 3, new Intent(c, Podsjetnik.class).setAction(KRAJ),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
    }

    /* ---------- odbijen poziv ---------- */
    static void odbijen(Context c, String broj) {
        synchronized (Podsjetnik.class) {
            String ime = broj.isEmpty() ? "" : ime(c, broj);
            Boolean poslano = null;
            SharedPreferences s = sp(c);
            Set<String> vec = new HashSet<>(s.getStringSet("smsNa", new HashSet<String>()));
            if (s.getBoolean("sms", false) && ima(c, "android.permission.SEND_SMS") && Broj.zaSms(broj, ime != null && !ime.isEmpty()) && vec.add(Broj.kljuc(broj))) {
                s.edit().putStringSet("smsNa", vec).commit();
                poslano = posalji(c, broj, s.getString("txt", TEKST));
            }
            try {
                JSONArray a = new JSONArray(s.getString("log", "[]")), b = new JSONArray();
                for (int i = Math.max(0, a.length() - 29); i < a.length(); i++) b.put(a.get(i));
                b.put(new JSONObject().put("n", broj).put("i", ime == null ? "" : ime).put("t", System.currentTimeMillis()).put("s", poslano == null ? 0 : poslano ? 1 : -1));
                s.edit().putString("log", b.toString()).commit();
            } catch (JSONException e) { Log.e(TAG, "spisak", e); }
        }
    }

    private static boolean posalji(Context c, String broj, String t) {
        try {
            SmsManager m = Build.VERSION.SDK_INT >= 31 ? c.getSystemService(SmsManager.class) : SmsManager.getDefault();
            PendingIntent pi = PendingIntent.getBroadcast(c, 1000 + (broj.hashCode() & 0xffff), new Intent(c, Podsjetnik.class).setAction(POSLANO).putExtra("n", broj),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            m.sendTextMessage(broj, null, t, pi, null);
            return true;
        } catch (RuntimeException e) { Log.w(TAG, "SMS nije poslan", e); return false; }
    }

    /** Mreža je javila da SMS nije otišao. */
    static void nijePoslan(Context c, String broj) {
        synchronized (Podsjetnik.class) {
            try {
                JSONArray a = new JSONArray(sp(c).getString("log", "[]"));
                for (int i = 0; i < a.length(); i++) { JSONObject o = a.getJSONObject(i); if (o.optInt("s") == 1 && broj.equals(o.optString("n"))) o.put("s", -1); }
                sp(c).edit().putString("log", a.toString()).commit();
            } catch (JSONException e) { Log.e(TAG, "spisak", e); }
        }
    }

    private static String ime(Context c, String broj) {
        if (!ima(c, "android.permission.READ_CONTACTS")) return "";
        Uri u = Uri.withAppendedPath(ContactsContract.PhoneLookup.CONTENT_FILTER_URI, Uri.encode(broj));
        try (Cursor k = c.getContentResolver().query(u, new String[]{ContactsContract.PhoneLookup.DISPLAY_NAME}, null, null, null)) {
            return k != null && k.moveToFirst() ? k.getString(0) : "";
        } catch (RuntimeException e) { return ""; }
    }
}
