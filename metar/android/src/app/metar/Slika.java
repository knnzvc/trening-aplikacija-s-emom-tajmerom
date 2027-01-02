package app.metar;

import android.content.*;
import android.database.*;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.*;

/** Dva fajla iz keša: u kamera.jpg upisuje aplikacija Kamera, a mjere.jpg čita ona kojoj se slika s mjerama pošalje. Obje samo uz dozvolu za taj fajl. */
public class Slika extends ContentProvider {
    static final String KAMERA = "kamera.jpg", MJERE = "mjere.jpg";
    static Uri uri(String ime) { return Uri.parse("content://app.metar.slika/" + ime); }
    static File fajl(Context c, String ime) { return new File(c.getCacheDir(), ime); }

    /** Nudi kome da ode mjere.jpg; bira čovjek. */
    static void posalji(android.app.Activity a) {
        Uri u = uri(MJERE);
        Intent i = new Intent(Intent.ACTION_SEND).setType("image/jpeg").putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        i.setClipData(ClipData.newRawUri("", u));
        a.startActivity(Intent.createChooser(i, null));
    }

    @Override public boolean onCreate() { return true; }
    @Override public String getType(Uri u) { return "image/jpeg"; }
    @Override public ParcelFileDescriptor openFile(Uri u, String mode) throws FileNotFoundException {
        String ime = u.getLastPathSegment();
        if (!KAMERA.equals(ime) && !(MJERE.equals(ime) && "r".equals(mode))) throw new FileNotFoundException(ime);
        return ParcelFileDescriptor.open(fajl(getContext(), ime), ParcelFileDescriptor.parseMode(mode));
    }
    @Override public Cursor query(Uri u, String[] cols, String sel, String[] args, String order) {
        if (cols == null) cols = new String[] { OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE };
        MatrixCursor c = new MatrixCursor(cols);
        String ime = u.getLastPathSegment();
        if (!KAMERA.equals(ime) && !MJERE.equals(ime)) return c;
        Object[] row = new Object[cols.length];
        for (int i = 0; i < cols.length; i++) row[i] = OpenableColumns.SIZE.equals(cols[i]) ? (Object) fajl(getContext(), ime).length() : OpenableColumns.DISPLAY_NAME.equals(cols[i]) ? ime : null;
        c.addRow(row);
        return c;
    }
    @Override public Uri insert(Uri u, ContentValues v) { return null; }
    @Override public int update(Uri u, ContentValues v, String s, String[] a) { return 0; }
    @Override public int delete(Uri u, String s, String[] a) { return 0; }
}
