package app.trening.emom;

import android.app.*;
import android.content.*;
import android.os.Build;
import android.util.Log;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONException;
import org.json.JSONObject;

/** Obavještenja: postavlja po jedan alarm za sljedeći događaj, prikazuje ga i prima dugme "Popio sam". */
public class Podsjetnik extends BroadcastReceiver {
    static final String ALARM = "app.trening.emom.ALARM", GOTOVO = "app.trening.emom.GOTOVO", TAG = "Podsjetnik";

    static SharedPreferences sp(Context c) { return c.getSharedPreferences("rem", Context.MODE_PRIVATE); }
    static Set<String> set(Context c, String k) { return new HashSet<>(sp(c).getStringSet(k, new HashSet<String>())); }

    @Override public void onReceive(Context c, Intent i) {
        if (GOTOVO.equals(i.getAction())) {
            String key = i.getStringExtra("key");
            if (key == null) return;
            synchronized (Podsjetnik.class) {
                Set<String> d = set(c, "done"), p = set(c, "pending");
                d.add(key); p.add(key);
                sp(c).edit().putStringSet("done", d).putStringSet("pending", p).commit();
            }
            skloni(c, key.substring(0, key.indexOf(':')));
        }
        if (Mir.POSLANO.equals(i.getAction())) {
            if (getResultCode() != -1) Mir.nijePoslan(c, String.valueOf(i.getStringExtra("n")));
            return;
        }
        Mir.provjeri(c);
        obradi(c);
    }

    /** Prikaži sve što je dospjelo i zakaži sljedeće. */
    static synchronized void obradi(Context c) {
        // tokom treninga ništa ne stiže; Mir.iskljuci poziva ovo ponovo i tada stiže sve što je čekalo
        if (Mir.cekaj(c)) { zakazi(c, 0); return; }
        SharedPreferences s = sp(c);
        String json = s.getString("list", "[]");
        long now = System.currentTimeMillis(), last = Math.min(s.getLong("last", now), now);
        try {
            Set<String> done = set(c, "done");
            for (JSONObject e : Raspored.due(json, last, now, done)) prikazi(c, e);
            s.edit().putLong("last", now).commit();
            zakazi(c, Raspored.next(json, now, done));
        } catch (JSONException | java.time.DateTimeException e) { Log.e(TAG, "raspored", e); }
    }

    private static void zakazi(Context c, long at) {
        alarm(c, at, PendingIntent.getBroadcast(c, 1, new Intent(c, Podsjetnik.class).setAction(ALARM),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
    }

    static void alarm(Context c, long at, PendingIntent pi) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        am.cancel(pi);
        if (at == 0) return;
        try {
            if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()) { am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi); return; }
        } catch (SecurityException e) { Log.w(TAG, "bez tačnih alarma", e); }
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
    }

    static int id(String k) { return 100 + (k.hashCode() & 0xffff); }
    static void skloni(Context c, String k) { c.getSystemService(NotificationManager.class).cancel(id(k)); }

    private static void prikazi(Context c, JSONObject e) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        NotificationChannel ch = new NotificationChannel("podsjetnici", "Podsjetnici", NotificationManager.IMPORTANCE_HIGH);
        nm.createNotificationChannel(ch);
        String k = e.optString("k"), x = e.optString("x"), key = Raspored.key(e);
        PendingIntent open = PendingIntent.getActivity(c, 2, new Intent(c, Main.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        // na zaključanom ekranu se vidi samo opšti tekst
        Notification pub = new Notification.Builder(c, "podsjetnici").setSmallIcon(R.drawable.nt).setContentTitle("Podsjetnik").build();
        Notification.Builder b = new Notification.Builder(c, "podsjetnici").setSmallIcon(R.drawable.nt).setColor(0xffe2b23c)
            .setContentTitle(e.optString("t")).setContentText(x).setStyle(new Notification.BigTextStyle().bigText(x))
            .setContentIntent(open).setAutoCancel(true).setCategory(Notification.CATEGORY_REMINDER)
            .setVisibility(Notification.VISIBILITY_PRIVATE).setPublicVersion(pub);
        String btn = e.optString("b");
        if (!btn.isEmpty()) {
            PendingIntent ok = PendingIntent.getBroadcast(c, id(key), new Intent(c, Podsjetnik.class).setAction(GOTOVO).putExtra("key", key),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            b.addAction(new Notification.Action.Builder(null, btn, ok).build());
        }
        nm.notify(id(k), b.build());
    }
}
