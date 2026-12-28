package app.troskovi.licni;

import android.app.*;
import android.content.*;
import android.os.Build;
import java.io.IOException;
import java.time.*;
import org.json.*;

/** Jutarnje obavještenje o jučerašnjoj potrošnji i podsjetnik na svaki puni sat. Za svako se zakazuje po jedan, sljedeći alarm. */
public class Jutro extends BroadcastReceiver {
    private static final String ALARM = "app.troskovi.licni.JUTRO", KANAL = "jutro", ALARM_SAT = "app.troskovi.licni.SAT", KANAL_SAT = "sat";

    @Override public void onReceive(Context c, Intent i) {
        try {
            JSONObject s = new JSONObject(Podaci.citaj(c));
            LocalTime u = Racun.vrijeme(s);
            LocalDateTime sad = LocalDateTime.now();
            SharedPreferences p = Podaci.pref(c);
            if (u != null && Racun.treba(u, sad, p.getString("jutro", ""))) {
                p.edit().putString("jutro", sad.toLocalDate().toString()).commit();
                prikazi(c, s);
                String ko = Racun.slavi(s, sad.toLocalDate());
                if (!ko.isEmpty()) objavi(c, 2, "Danas je rođendan: " + ko, "Dodirni za čestitku.", "Danas je rođendan");
            }
            String sat = Racun.satZa(Racun.sati(s), sad, p.getString("sat", ""));
            if (sat != null) {
                p.edit().putString("sat", sat).commit();
                podsjeti(c);
            }
        } catch (IOException | JSONException | DateTimeException e) { /* još nema podataka */ }
        zakazi(c);
    }

    static void zakazi(Context c) {
        LocalDateTime sad = LocalDateTime.now(), jutro = null, sat = null;
        try {
            JSONObject s = new JSONObject(Podaci.citaj(c));
            LocalTime u = Racun.vrijeme(s);
            int[] r = Racun.sati(s);
            if (u != null) jutro = Racun.sljedeci(u, sad);
            if (r != null) sat = Racun.sljedeciSat(r, sad);
        } catch (IOException | JSONException | DateTimeException e) { /* još nema podataka */ }
        alarm(c, 1, ALARM, jutro);
        alarm(c, 10, ALARM_SAT, sat);
    }

    private static void alarm(Context c, int kod, String akcija, LocalDateTime t) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        PendingIntent pi = PendingIntent.getBroadcast(c, kod, new Intent(c, Jutro.class).setAction(akcija), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        am.cancel(pi);
        if (t == null) return;
        long kad = t.atZone(ZoneId.systemDefault()).toInstant().toEpochMilli();
        if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, kad, pi);
        else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, kad, pi);
    }

    /** Dodir otvara unos troška; ako se ne dodirne, Android ga sam povuče poslije 10 minuta. */
    static void podsjeti(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel(KANAL_SAT, "Unesi potrošnju (puni sat)", NotificationManager.IMPORTANCE_DEFAULT));
        PendingIntent unos = PendingIntent.getActivity(c, 3, new Intent(c, Main.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK).putExtra("unos", true), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        nm.notify(3, new Notification.Builder(c, KANAL_SAT).setSmallIcon(R.drawable.znak).setColor(0xff3f6bff).setContentTitle("Unesi potrošnju").setContentText("Dodirni i upiši trošak.")
            .setContentIntent(unos).setAutoCancel(true).setTimeoutAfter(Racun.MINUTA * 60000L).setCategory(Notification.CATEGORY_REMINDER).setVisibility(Notification.VISIBILITY_PUBLIC).build());
    }

    static void prikazi(Context c, JSONObject s) throws JSONException {
        String[] t = Racun.poruka(s, LocalDate.now());
        objavi(c, 1, t[0], t[1], "Jutarnji pregled troškova");
    }

    private static void objavi(Context c, int id, String naslov, String tekst, String javniNaslov) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel(KANAL, "Jutarnji pregled", NotificationManager.IMPORTANCE_HIGH));
        PendingIntent otvori = PendingIntent.getActivity(c, 2, new Intent(c, Main.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        // ako telefon krije osjetljiv sadržaj, na zaključanom ekranu nema iznosa
        Notification javno = new Notification.Builder(c, KANAL).setSmallIcon(R.drawable.znak).setContentTitle(javniNaslov).build();
        nm.notify(id, new Notification.Builder(c, KANAL).setSmallIcon(R.drawable.znak).setColor(0xff3f6bff).setContentTitle(naslov).setContentText(tekst)
            .setStyle(new Notification.BigTextStyle().bigText(tekst)).setContentIntent(otvori).setAutoCancel(true).setCategory(Notification.CATEGORY_REMINDER)
            .setVisibility(Notification.VISIBILITY_PRIVATE).setPublicVersion(javno).build());
    }
}
