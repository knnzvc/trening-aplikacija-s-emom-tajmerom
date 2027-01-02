package app.gradiliste.betonara;

import android.app.*;
import android.app.job.*;
import android.content.*;
import app.gradiliste.veza.Veza;
import java.util.*;
import org.json.*;

/**
 * Javlja nove, izmijenjene i otkazane narudžbe betona. Dok aplikacija nije otvorena, baza se pita svakih 15 minuta (češće Android ne dozvoljava),
 * a narudžba koju rukovalac nije otvorio javlja se ponovo svaki sat od 6 do 20 h.
 */
public class Stiglo extends JobService {
    static final int POSAO = 2, NARUDZBA = 1;
    static final String KANAL = "narudzbe";
    private static final long SAT = 3600000L;

    static void zakazi(Context c) {
        JobScheduler js = c.getSystemService(JobScheduler.class);
        if (!Slanje.povezan(c)) js.cancel(POSAO);
        else if (js.getPendingJob(POSAO) == null)
            js.schedule(new JobInfo.Builder(POSAO, new ComponentName(c, Stiglo.class)).setPeriodic(15 * 60000L).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true).build());
    }

    private static SharedPreferences pref(Context c) { return c.getSharedPreferences("stiglo", MODE_PRIVATE); }
    private static JSONObject javljeno(Context c) { try { return new JSONObject(pref(c).getString("javljeno", "{}")); } catch (JSONException e) { return new JSONObject(); } }

    static String dan(Calendar d) { return String.format(Locale.US, "%04d-%02d-%02d", d.get(Calendar.YEAR), d.get(Calendar.MONTH) + 1, d.get(Calendar.DAY_OF_MONTH)); }
    static String kolicina(double k) { return (k == Math.rint(k) ? String.valueOf((long) k) : String.valueOf(Math.round(k * 100) / 100.0)).replace('.', ',') + " m³"; }

    /**
     * Šta treba javiti: {id, naslov, tekst}. j = {id: {i: izmjena, t: kad je javljeno, p: pregledano}} i mijenja se usput; narudžbe kojih više nema se zaborave.
     */
    static List<String[]> zaJaviti(JSONArray nar, JSONObject j, Calendar sad) throws JSONException {
        List<String[]> l = new ArrayList<>();
        Set<String> ima = new HashSet<>();
        Calendar s = (Calendar) sad.clone();
        s.add(Calendar.DAY_OF_MONTH, 1);
        String danas = dan(sad), sutra = dan(s);
        long t = sad.getTimeInMillis();
        int h = sad.get(Calendar.HOUR_OF_DAY);
        for (int i = 0; i < nar.length(); i++) {
            JSONObject n = nar.getJSONObject(i), x = j.optJSONObject(n.getString("id"));
            String id = n.getString("id"), d = n.getString("dan");
            int izm = n.getInt("izm");
            ima.add(id);
            boolean nova = x == null || x.optInt("i") < izm, otkazano = n.optBoolean("otkazano");
            if (d.compareTo(danas) < 0 || (otkazano && x == null)) continue; // otkazana prije nego što je stigla
            if (!nova && (x.optBoolean("p") || t - x.optLong("t") < SAT || h < 6 || h >= 20)) continue;
            String gdje = n.optString("gdje"), kad = (d.equals(danas) ? "danas" : d.equals(sutra) ? "sutra" : Integer.parseInt(d.substring(8)) + "." + Integer.parseInt(d.substring(5, 7)) + ".") + " u " + n.getString("sat").replaceFirst("^0", "");
            l.add(new String[] { id, otkazano ? "Otkazan beton " + n.getString("klasa") : nova && x != null ? "Izmijenjena narudžba: " + n.getString("klasa") : nova ? "Nova narudžba: " + n.getString("klasa") : "Nije pregledano: " + n.getString("klasa"),
                kolicina(n.getDouble("kol")) + ", " + kad + (gdje.isEmpty() ? "" : "\n" + gdje) });
            j.put(id, new JSONObject().put("i", izm).put("t", t).put("p", false));
        }
        for (Iterator<String> i = j.keys(); i.hasNext(); ) if (!ima.contains(i.next())) i.remove();
        return l;
    }

    /** Tekst spiska iz baze; zove ga i otvorena aplikacija, pa se ista narudžba ne javlja dva puta. */
    static synchronized void obradi(Context c, String tekst) {
        try {
            JSONObject o = tekst.isEmpty() ? null : new JSONObject(tekst);
            if (o == null || !"beton".equals(o.optString("gradiliste"))) return;
            JSONObject j = javljeno(c);
            List<String[]> l = zaJaviti(o.getJSONArray("nar"), j, Calendar.getInstance());
            pref(c).edit().putString("javljeno", j.toString()).commit();
            if (l.isEmpty()) return;
            NotificationManager m = c.getSystemService(NotificationManager.class);
            m.createNotificationChannel(new NotificationChannel(KANAL, "Narudžbe betona", NotificationManager.IMPORTANCE_HIGH));
            for (String[] x : l) m.notify(x[0], NARUDZBA, new Notification.Builder(c, KANAL).setSmallIcon(R.drawable.znak).setColor(0xff222b33).setAutoCancel(true)
                .setContentTitle(x[1]).setContentText(x[2]).setStyle(new Notification.BigTextStyle().bigText(x[2]))
                .setContentIntent(PendingIntent.getActivity(c, 0, new Intent(c, Main.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)).build());
        } catch (JSONException e) { /* novija verzija Gradilišta; sljedeći put */ }
    }

    static synchronized void pregledano(Context c, String id, int izmjena) {
        try {
            pref(c).edit().putString("javljeno", javljeno(c).put(id, new JSONObject().put("i", izmjena).put("t", 0).put("p", true)).toString()).commit();
        } catch (JSONException e) { /* ne dešava se */ }
        c.getSystemService(NotificationManager.class).cancel(id, NARUDZBA);
    }

    @Override public boolean onStartJob(final JobParameters p) {
        final Context c = getApplicationContext();
        Slanje.RED.execute(new Runnable() { @Override public void run() {
            Veza v = Slanje.veza(c);
            Veza.Odgovor o = v == null ? null : v.spisak();
            if (o != null && o.ok()) obradi(c, o.tekst);
            jobFinished(p, false);
        } });
        return true;
    }
    @Override public boolean onStopJob(JobParameters p) { return false; }
}
