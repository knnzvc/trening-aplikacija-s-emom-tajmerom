package app.gradiliste.sati;

import android.content.Context;
import android.util.AtomicFile;
import java.io.*;

/** Sačuvani podaci. Upisuje ih samo jedna stranica: otvorena aplikacija ili, dok nije otvorena, Pozadina. Ona koju je druga smijenila više ne može ništa prepisati. */
final class Podaci {
    private static Object vlasnik;

    private static AtomicFile fajl(Context c) { return new AtomicFile(new File(c.getFilesDir(), Kopija.DATA)); }

    static synchronized void preuzmi(Object ko) { vlasnik = ko; }

    /** Prazan tekst ako još ništa nije sačuvano. */
    static synchronized String citaj(Context c) throws IOException {
        try { return new String(fajl(c).readFully(), "UTF-8"); } catch (FileNotFoundException e) { return ""; }
    }

    static synchronized boolean pisi(Context c, Object ko, String t) {
        if (ko != vlasnik) return false;
        AtomicFile f = fajl(c);
        FileOutputStream o = null;
        try { o = f.startWrite(); o.write(t.getBytes("UTF-8")); f.finishWrite(o); }
        catch (IOException e) { if (o != null) f.failWrite(o); return false; }
        return true;
    }
}
