package app.pozadine.galerija;

import android.content.ContentUris;
import android.content.Context;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore.Images;
import java.util.*;
import org.json.*;

/** Folderi i slike iz galerije telefona (MediaStore). Samo čitanje. */
final class Galerija {
    static final Uri SVE = Images.Media.EXTERNAL_CONTENT_URI;

    static Uri uri(long id) { return ContentUris.withAppendedId(SVE, id); }

    /** "sve", "dio" (Android 14: samo odabrane slike) ili "ne" */
    static String dozvola(Context c) {
        if (ima(c, Build.VERSION.SDK_INT >= 33 ? "android.permission.READ_MEDIA_IMAGES" : "android.permission.READ_EXTERNAL_STORAGE")) return "sve";
        return Build.VERSION.SDK_INT >= 34 && ima(c, "android.permission.READ_MEDIA_VISUAL_USER_SELECTED") ? "dio" : "ne";
    }
    private static boolean ima(Context c, String d) { return c.checkSelfPermission(d) == PackageManager.PERMISSION_GRANTED; }

    /** Svi folderi sa slikama, oni s najnovijom slikom prvi: [{id, name, path, count, cover}] */
    static JSONArray folderi(Context c) throws JSONException {
        Map<String, JSONObject> m = new LinkedHashMap<>();
        boolean put = Build.VERSION.SDK_INT >= 29;
        String[] k = put ? new String[] { "_id", "bucket_id", "bucket_display_name", "relative_path" } : new String[] { "_id", "bucket_id", "bucket_display_name" };
        if (!dozvola(c).equals("ne")) try (Cursor q = c.getContentResolver().query(SVE, k, null, null, "date_modified DESC")) {
            while (q != null && q.moveToNext()) {
                String id = q.getString(1);
                if (id == null) continue;
                JSONObject o = m.get(id);
                if (o == null) {
                    String ime = q.getString(2);
                    m.put(id, o = new JSONObject().put("id", id).put("name", ime == null ? "Memorija telefona" : ime)
                        .put("path", put ? q.getString(3) : "").put("cover", q.getLong(0)).put("count", 0));
                }
                o.put("count", o.getInt("count") + 1);
            }
        }
        return new JSONArray(m.values());
    }

    /** Slike iz datih foldera, poredane po želji. */
    static List<Long> slike(Context c, JSONArray folderi, String red, boolean samoUspravne, Set<Long> izbacene) {
        List<Long> l = new ArrayList<>();
        int n = folderi == null ? 0 : folderi.length();
        if (n == 0 || dozvola(c).equals("ne")) return l;
        String[] a = new String[n];
        StringBuilder gdje = new StringBuilder("bucket_id IN (");
        for (int i = 0; i < n; i++) { a[i] = folderi.optString(i); gdje.append(i == 0 ? "?" : ",?"); }
        String sort = red.equals("name") ? "_display_name COLLATE NOCASE, _id" : red.equals("old") ? "date_modified, _id" : "date_modified DESC, _id DESC";
        try (Cursor q = c.getContentResolver().query(SVE, new String[] { "_id", "width", "height", "orientation" }, gdje.append(')').toString(), a, sort)) {
            while (q != null && q.moveToNext()) {
                long id = q.getLong(0);
                if (izbacene.contains(id)) continue;
                if (samoUspravne) {
                    int w = q.getInt(1), h = q.getInt(2);
                    boolean okrenuta = q.getInt(3) % 180 != 0;
                    if (w > 0 && h > 0 && (okrenuta ? h > w : w > h)) continue;
                }
                l.add(id);
            }
        }
        return l;
    }
}
