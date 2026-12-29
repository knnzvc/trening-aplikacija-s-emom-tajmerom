package app.trening.emom;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Čista logika rasporeda. Događaj: {at:"2026-12-28T06:30", k:vrsta, d:datum, t:naslov, x:tekst, b:dugme}. */
final class Raspored {
    static final long STARO = 3 * 3600 * 1000L;
    private Raspored() {}

    static long ms(String at) { return LocalDateTime.parse(at).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli(); }

    static String key(JSONObject e) { return e.optString("k") + ":" + e.optString("d"); }

    /** Označena kupovina (vrste na "z") važi i za sve naredne dane, ostalo samo za svoj dan. */
    static boolean gotov(JSONObject e, Set<String> done) {
        String k = e.optString("k");
        if (k.startsWith("z")) { for (String d : done) if (d.startsWith(k + ":")) return true; return false; }
        return done.contains(key(e));
    }

    /** Događaji u (from, to], bez završenih; oni stariji od STARO se preskaču. */
    static List<JSONObject> due(String json, long from, long to, Set<String> done) throws JSONException {
        List<JSONObject> out = new ArrayList<>();
        JSONArray a = new JSONArray(json);
        for (int i = 0; i < a.length(); i++) {
            JSONObject e = a.getJSONObject(i);
            long t = ms(e.getString("at"));
            if (t > from && t <= to && to - t <= STARO && !gotov(e, done)) out.add(e);
        }
        return out;
    }

    /** Vrijeme prvog sljedećeg događaja poslije now, ili 0. */
    static long next(String json, long now, Set<String> done) throws JSONException {
        long best = 0;
        JSONArray a = new JSONArray(json);
        for (int i = 0; i < a.length(); i++) {
            JSONObject e = a.getJSONObject(i);
            long t = ms(e.getString("at"));
            if (t > now && (best == 0 || t < best) && !gotov(e, done)) best = t;
        }
        return best;
    }
}
