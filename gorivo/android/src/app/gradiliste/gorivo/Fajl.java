package app.gradiliste.gorivo;

import android.content.*;
import android.database.*;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.*;

/** Fajl s upisima koji Viber smije pročitati samo kad mu ga korisnik pošalje. Naziv je u adresi, a sadržaj uvijek isti fajl iz keša. */
public class Fajl extends ContentProvider {
    static Uri uri(String ime) { return new Uri.Builder().scheme("content").authority("app.gradiliste.gorivo.fajl").appendPath(ime).build(); }
    static File fajl(Context c) { return new File(c.getCacheDir(), "slanje.json"); }

    @Override public boolean onCreate() { return true; }
    @Override public String getType(Uri u) { return "application/json"; }
    @Override public ParcelFileDescriptor openFile(Uri u, String mode) throws FileNotFoundException {
        if (!"r".equals(mode)) throw new FileNotFoundException(mode);
        return ParcelFileDescriptor.open(fajl(getContext()), ParcelFileDescriptor.MODE_READ_ONLY);
    }
    @Override public Cursor query(Uri u, String[] cols, String sel, String[] args, String order) {
        if (cols == null) cols = new String[] { OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE };
        MatrixCursor c = new MatrixCursor(cols);
        Object[] row = new Object[cols.length];
        for (int i = 0; i < cols.length; i++) row[i] = OpenableColumns.SIZE.equals(cols[i]) ? (Object) fajl(getContext()).length() : OpenableColumns.DISPLAY_NAME.equals(cols[i]) ? u.getLastPathSegment() : null;
        c.addRow(row);
        return c;
    }
    @Override public Uri insert(Uri u, ContentValues v) { return null; }
    @Override public int update(Uri u, ContentValues v, String s, String[] a) { return 0; }
    @Override public int delete(Uri u, String s, String[] a) { return 0; }
}
