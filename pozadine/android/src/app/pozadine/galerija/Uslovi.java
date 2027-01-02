package app.pozadine.galerija;

import org.json.JSONArray;
import org.json.JSONObject;

/** Da li posebno pravilo važi u datom trenutku. Bez Androida, da se može provjeriti i na računaru. */
final class Uslovi {
    /** Stanje telefona. dan: 1 = ponedjeljak ... 7 = nedjelja, minut: od ponoći. */
    static final class Sada { int minut, dan, mjesec, baterija; boolean punjac, tamno; }

    static boolean vazi(JSONObject r, Sada s) {
        if (!r.optBoolean("on", true)) return false;
        int dan = s.dan;
        if (r.has("from") && r.has("to")) {
            int od = r.optInt("from"), fo = r.optInt("to");
            if (od < fo) { if (s.minut < od || s.minut >= fo) return false; }
            else if (od > fo) {
                if (s.minut < od && s.minut >= fo) return false;
                if (s.minut < fo) dan = dan == 1 ? 7 : dan - 1; // poslije ponoći još traje jučerašnja noć
            }
        }
        if (!sadrzi(r.optJSONArray("days"), dan) || !sadrzi(r.optJSONArray("months"), s.mjesec)) return false;
        String b = r.optString("power"), t = r.optString("theme");
        if (b.equals("charging") && !s.punjac) return false;
        if (b.equals("low") && (s.punjac || s.baterija > 20)) return false;
        if (t.equals("dark") && !s.tamno) return false;
        return !(t.equals("light") && s.tamno);
    }

    /** Prazan spisak znači da uslov nije postavljen. */
    private static boolean sadrzi(JSONArray a, int n) {
        if (a == null || a.length() == 0) return true;
        for (int i = 0; i < a.length(); i++) if (a.optInt(i) == n) return true;
        return false;
    }
}
