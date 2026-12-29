package app.gradiliste.sati;

import android.content.*;
import android.database.*;
import android.graphics.*;
import android.media.ExifInterface;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.*;

/** Slike računa i spisak imena za aplikaciju gorivo/. Kamera upisuje, a druge aplikacije čitaju samo fajl za koji dobiju dozvolu. */
public class Slike extends ContentProvider {
    static final String CAMERA = "kamera.jpg", SPISAK = "Spisak-za-gorivo.json";
    static final int MAX = 1600;

    static Uri uri(String name) { return Uri.parse("content://app.gradiliste.sati.slike/" + name); }
    static File camera(Context c) { return new File(c.getCacheDir(), CAMERA); }

    static File spisak(Context c) { return new File(c.getCacheDir(), SPISAK); }

    static File file(Context c, String name) throws FileNotFoundException {
        if (SPISAK.equals(name)) return spisak(c);
        if (name != null && name.matches("naj-\\w+\\.png")) return new File(c.getCacheDir(), name); // čestitka radniku mjeseca
        if (name == null || !name.matches("\\w+\\.jpg")) throw new FileNotFoundException(name);
        if (name.equals(CAMERA)) return camera(c);
        File d = new File(c.getFilesDir(), Kopija.DIR);
        d.mkdirs();
        return new File(d, name);
    }

    static void shrink(File in, File out) throws IOException { shrink(in, out, MAX); }
    static void shrink(File in, File out, int MAX) throws IOException {
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inJustDecodeBounds = true;
        BitmapFactory.decodeFile(in.getPath(), o);
        int max = Math.max(o.outWidth, o.outHeight);
        if (max <= 0) throw new IOException("nije slika");
        o.inJustDecodeBounds = false;
        for (o.inSampleSize = 1; max / (o.inSampleSize * 2) >= MAX; ) o.inSampleSize *= 2;
        Bitmap b = BitmapFactory.decodeFile(in.getPath(), o);
        if (b == null) throw new IOException("nije slika");
        int e = new ExifInterface(in.getPath()).getAttributeInt(ExifInterface.TAG_ORIENTATION, 1);
        Matrix m = new Matrix();
        float s = Math.min(1f, (float) MAX / Math.max(b.getWidth(), b.getHeight()));
        m.postScale(s, s);
        m.postRotate(e == 3 ? 180 : e == 6 ? 90 : e == 8 ? 270 : 0);
        b = Bitmap.createBitmap(b, 0, 0, b.getWidth(), b.getHeight(), m, true);
        try (OutputStream w = new FileOutputStream(out)) {
            if (!b.compress(Bitmap.CompressFormat.JPEG, 78, w)) throw new IOException("slika nije upisana");
        }
    }

    @Override public boolean onCreate() { return true; }
    @Override public String getType(Uri u) { return SPISAK.equals(u.getLastPathSegment()) ? "application/json" : u.getLastPathSegment().endsWith(".png") ? "image/png" : "image/jpeg"; }
    @Override public ParcelFileDescriptor openFile(Uri u, String mode) throws FileNotFoundException {
        return ParcelFileDescriptor.open(file(getContext(), u.getLastPathSegment()), ParcelFileDescriptor.parseMode(mode));
    }
    @Override public Cursor query(Uri u, String[] cols, String sel, String[] args, String order) {
        if (cols == null) cols = new String[] { OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE };
        MatrixCursor c = new MatrixCursor(cols);
        Object[] row = new Object[cols.length];
        try {
            File f = file(getContext(), u.getLastPathSegment());
            for (int i = 0; i < cols.length; i++) row[i] = OpenableColumns.SIZE.equals(cols[i]) ? (Object) f.length() : OpenableColumns.DISPLAY_NAME.equals(cols[i]) ? (SPISAK.equals(f.getName()) ? "" : "racun-") + f.getName() : null;
            c.addRow(row);
        } catch (FileNotFoundException e) { /* prazan odgovor */ }
        return c;
    }
    @Override public Uri insert(Uri u, ContentValues v) { return null; }
    @Override public int update(Uri u, ContentValues v, String s, String[] a) { return 0; }
    @Override public int delete(Uri u, String s, String[] a) { return 0; }
}
