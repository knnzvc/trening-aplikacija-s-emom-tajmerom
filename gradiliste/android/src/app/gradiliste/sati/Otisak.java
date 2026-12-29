package app.gradiliste.sati;

import android.content.*;
import android.hardware.biometrics.BiometricPrompt;
import android.os.*;

/** Potvrda otiskom prsta. Javlja "da", "ne", "sifra" (izabrana šifra umjesto otiska), "nema" (telefon nema čitač ili otisak nije podešen) ili "zakljucano" (previše pokušaja). */
final class Otisak extends BiometricPrompt.AuthenticationCallback {
    interface Javi { void ishod(String s); }
    private final Javi javi;
    private Otisak(Javi j) { javi = j; }

    static void trazi(Context c, String tekst, final boolean sifra, final Javi j) {
        BiometricPrompt.Builder b = new BiometricPrompt.Builder(c).setTitle("Potvrdi otiskom prsta").setDescription(tekst)
            .setNegativeButton(sifra ? "Upiši šifru" : "Odustani", c.getMainExecutor(), new DialogInterface.OnClickListener() { @Override public void onClick(DialogInterface d, int w) { j.ishod(sifra ? "sifra" : "ne"); } });
        if (Build.VERSION.SDK_INT >= 29) b.setConfirmationRequired(false);
        b.build().authenticate(new CancellationSignal(), c.getMainExecutor(), new Otisak(j));
    }

    static String ishod(int kod) {
        switch (kod) {
            case 7: case 9: return "zakljucano";
            case 1: case 11: case 12: case 14: case 15: return "nema";
            default: return "ne";
        }
    }

    @Override public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult r) { javi.ishod("da"); }
    @Override public void onAuthenticationError(int kod, CharSequence t) { javi.ishod(ishod(kod)); }
}
