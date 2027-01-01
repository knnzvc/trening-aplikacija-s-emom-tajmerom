package app.gradiliste.sati;

import android.content.Context;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.provider.CallLog.Calls;
import java.util.Calendar;
import org.json.*;

/** Koliko je danas bilo poziva od 7 do 17 h, iz evidencije poziva telefona. Čita se samo vrsta poziva, bez brojeva i imena. */
final class Pozivi {
    private Pozivi() { }
    static final String DOZVOLA = "android.permission.READ_CALL_LOG";
    static boolean dozvola(Context c) { return c.checkSelfPermission(DOZVOLA) == PackageManager.PERMISSION_GRANTED; }

    /** Početak (7:00) i kraj (17:00, nije uračunat) radnog vremena tog dana. */
    static long[] vrijeme(Calendar sad) {
        long[] r = new long[2];
        for (int i = 0; i < 2; i++) {
            Calendar k = (Calendar) sad.clone();
            k.set(Calendar.HOUR_OF_DAY, i == 0 ? 7 : 17); k.set(Calendar.MINUTE, 0); k.set(Calendar.SECOND, 0); k.set(Calendar.MILLISECOND, 0);
            r[i] = k.getTimeInMillis();
        }
        return r;
    }

    /** 0 primljen, 1 upućen, 2 propušten ili odbijen, -1 se ne broji (govorna pošta, blokiran). */
    static int vrsta(int tip) { return tip == 1 || tip == 7 ? 0 : tip == 2 ? 1 : tip == 3 || tip == 5 ? 2 : -1; }

    /** {dozvola, primljeni, upuceni, propusteni} */
    static String danas(Context c) {
        try {
            JSONObject o = new JSONObject().put("dozvola", dozvola(c));
            if (!dozvola(c)) return o.toString();
            int[] n = new int[3];
            long[] v = vrijeme(Calendar.getInstance());
            try (Cursor q = c.getContentResolver().query(Calls.CONTENT_URI, new String[] { Calls.TYPE }, Calls.DATE + ">=? AND " + Calls.DATE + "<?", new String[] { String.valueOf(v[0]), String.valueOf(v[1]) }, null)) {
                if (q == null) return "{}";
                while (q.moveToNext()) { int i = vrsta(q.getInt(0)); if (i >= 0) n[i]++; }
            }
            return o.put("primljeni", n[0]).put("upuceni", n[1]).put("propusteni", n[2]).toString();
        } catch (JSONException | RuntimeException e) { return "{}"; }
    }
}
