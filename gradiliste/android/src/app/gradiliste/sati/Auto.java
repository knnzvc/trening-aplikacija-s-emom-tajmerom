package app.gradiliste.sati;

import android.app.*;
import android.bluetooth.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.os.Build;
import java.util.Locale;
import org.json.*;

/** Telefon se Bluetoothom spojio na auto: ako je mjerenje kilometraže uključeno, a lokacija ugašena, javlja da se uključi. */
public class Auto extends BroadcastReceiver {
    static final int ID = 41;
    private static SharedPreferences pref(Context c) { return c.getSharedPreferences("voznja", Context.MODE_PRIVATE); }
    static boolean dozvola(Context c) { return Build.VERSION.SDK_INT < 31 || c.checkSelfPermission("android.permission.BLUETOOTH_CONNECT") == PackageManager.PERMISSION_GRANTED; }
    private static boolean suzuki(String ime) { return ime != null && ime.toLowerCase(Locale.ROOT).contains("suzuki"); }

    /** Upareni uređaji [{adresa, ime}]. Dok korisnik ne izabere drugi, auto je onaj koji u nazivu ima Suzuki. */
    static JSONArray uredjaji(Context c) throws JSONException {
        JSONArray l = new JSONArray();
        try {
            BluetoothManager m = c.getSystemService(BluetoothManager.class);
            if (dozvola(c) && m != null && m.getAdapter() != null) for (BluetoothDevice d : m.getAdapter().getBondedDevices()) {
                String ime = d.getName();
                l.put(new JSONObject().put("adresa", d.getAddress()).put("ime", ime == null ? d.getAddress() : ime));
                if (!pref(c).contains("auto") && suzuki(ime)) izaberi(c, d.getAddress());
            }
        } catch (RuntimeException e) { /* Bluetooth nije dostupan */ }
        return l;
    }
    static String izabran(Context c) { return pref(c).getString("auto", ""); }
    static void izaberi(Context c, String adresa) { pref(c).edit().putString("auto", adresa).putBoolean("spojen", false).apply(); }
    /** Zna se da korisnik nije u autu, pa ugašena lokacija tada nije prekid u mjerenju. */
    static boolean parkiran(Context c) { return dozvola(c) && !izabran(c).isEmpty() && !pref(c).getBoolean("spojen", false); }
    static void ugasen(Context c) { pref(c).edit().putBoolean("spojen", false).apply(); }
    static void skloni(Context c) { c.getSystemService(NotificationManager.class).cancel(ID); }

    @Override public void onReceive(Context c, Intent i) {
        try {
            BluetoothDevice d = i.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE);
            if (d == null || !dozvola(c)) return;
            if (!pref(c).contains("auto") && suzuki(d.getName())) izaberi(c, d.getAddress());
            if (!d.getAddress().equals(izabran(c))) return;
            boolean spojen = BluetoothDevice.ACTION_ACL_CONNECTED.equals(i.getAction());
            Voznja.otkucaj(c); // vrijeme do sada računa se po starom stanju
            pref(c).edit().putBoolean("spojen", spojen).apply();
            if (!spojen) { skloni(c); return; }
            if (!Voznja.ukljuceno(c) || Podsjetnik.odmor(c) || Podsjetnik.iskljuceno(c, "auto")) return;
            Voznja.kreni(c);
            if (Voznja.lokacija(c)) return;
            NotificationManager nm = c.getSystemService(NotificationManager.class);
            nm.createNotificationChannel(new NotificationChannel("auto", "Uključi lokaciju u autu", NotificationManager.IMPORTANCE_HIGH));
            nm.notify(ID, new Notification.Builder(c, "auto").setSmallIcon(R.drawable.znak).setColor(0xff10202e).setContentTitle("U autu si. Uključi lokaciju").setContentText("Dodirni i uključi je, da se izmjeri pređeni put.").setAutoCancel(true)
                .setContentIntent(PendingIntent.getActivity(c, ID, new Intent(android.provider.Settings.ACTION_LOCATION_SOURCE_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE)).build());
        } catch (RuntimeException e) { /* bez dozvole za Bluetooth */ }
    }
}
