package app.troskovi.licni;

import android.app.*;
import android.content.*;
import android.os.Build;
import java.io.IOException;
import java.time.*;
import org.json.*;

/** Jutarnje obavještenje o jučerašnjoj potrošnji. Zakazuje se po jedan alarm, za sljedeće jutro. */
public class Jutro extends BroadcastReceiver {
    private static final String ALARM = "app.troskovi.licni.JUTRO", KANAL = "jutro";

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
        } catch (IOException | JSONException | DateTimeException e) { /* još nema podataka */ }
        zakazi(c);
    }

    static void zakazi(Context c) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        PendingIntent pi = PendingIntent.getBroadcast(c, 1, new Intent(c, Jutro.class).setAction(ALARM), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        am.cancel(pi);
        try {
            LocalTime u = Racun.vrijeme(new JSONObject(Podaci.citaj(c)));
            if (u == null) return;
            long kad = Racun.sljedeci(u, LocalDateTime.now()).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli();
            if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, kad, pi);
            else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, kad, pi);
        } catch (IOException | JSONException | DateTimeException e) { /* još nema podataka */ }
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
