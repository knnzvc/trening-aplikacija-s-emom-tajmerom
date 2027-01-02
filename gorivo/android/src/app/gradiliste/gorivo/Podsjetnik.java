package app.gradiliste.gorivo;

import android.app.*;
import android.content.*;
import android.os.Build;
import java.util.Calendar;

/** Svaki dan u 17:30 podsjeti da upisano gorivo nije poslano. Kad je sve poslano, ne javlja se. */
public class Podsjetnik extends BroadcastReceiver {
    static final int SAT = 17, MIN = 30;
    static final String ALARM = "app.gradiliste.gorivo.ALARM", KANAL = "slanje";

    static SharedPreferences pref(Context c) { return c.getSharedPreferences("podsjetnik", Context.MODE_PRIVATE); }

    static void stanje(Context c, int neposlano) {
        pref(c).edit().putInt("neposlano", neposlano).apply();
        if (neposlano <= 0) c.getSystemService(NotificationManager.class).cancel(1);
    }

    static long sljedeci(Calendar sad) {
        Calendar c = (Calendar) sad.clone();
        c.set(Calendar.HOUR_OF_DAY, SAT); c.set(Calendar.MINUTE, MIN); c.set(Calendar.SECOND, 0); c.set(Calendar.MILLISECOND, 0);
        if (!c.after(sad)) c.add(Calendar.DAY_OF_MONTH, 1);
        return c.getTimeInMillis();
    }

    static void zakazi(Context c) {
        PendingIntent p = PendingIntent.getBroadcast(c, 0, new Intent(c, Podsjetnik.class).setAction(ALARM), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        AlarmManager am = c.getSystemService(AlarmManager.class);
        long t = sljedeci(Calendar.getInstance());
        if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, p); else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, p);
    }

    static String upisa(int n) { return n + (n % 10 == 1 && n % 100 != 11 ? " upis" : " upisa"); }

    /** n je broj iz save() u app.js. */
    static String[] tekst(int n, boolean povezan) {
        return n < 0 ? new String[] { "Jesi li poslao gorivo na Viber?", "Dodirni i potvrdi, da te ne podsjećam ponovo." }
            : povezan ? new String[] { "Gorivo još nije poslano", "Nije poslano: " + upisa(n) + ". Uključi internet i dodirni ovdje, pa će se poslati samo." }
            : new String[] { "Pošalji gorivo na Viber", "Nije poslano: " + upisa(n) + ". Dodirni da pošalješ." };
    }

    @Override public void onReceive(Context c, Intent i) {
        zakazi(c);
        int n = pref(c).getInt("neposlano", 0);
        if (!ALARM.equals(i.getAction()) || n == 0) return;
        String[] t = tekst(n, Slanje.povezan(c));
        NotificationManager m = c.getSystemService(NotificationManager.class);
        m.createNotificationChannel(new NotificationChannel(KANAL, "Podsjetnik za slanje", NotificationManager.IMPORTANCE_HIGH));
        m.notify(1, new Notification.Builder(c, KANAL).setSmallIcon(R.drawable.znak).setColor(0xff222b33).setAutoCancel(true)
            .setContentTitle(t[0]).setContentText(t[1]).setStyle(new Notification.BigTextStyle().bigText(t[1]))
            .setContentIntent(PendingIntent.getActivity(c, 0, new Intent(c, Main.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)).build());
    }
}
