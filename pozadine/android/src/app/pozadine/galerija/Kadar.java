package app.pozadine.galerija;

import android.content.Context;
import android.graphics.*;
import java.io.IOException;
import org.json.JSONObject;

/** Od slike iz galerije pravi gotovu pozadinu: veličina, kadar, zamućenje i zatamnjenje. */
final class Kadar {
    static final float SIRE = 1.2f; // koliko je pozadina šira od ekrana kad se pomjera

    /** null ako se slika ne može otvoriti (obrisana, oštećena) */
    static Bitmap napravi(Context c, long id, int w, int h, JSONObject cfg) {
        final int H = h, sire = cfg.optBoolean("parallax") ? Math.round(w * SIRE) : w;
        try {
            Bitmap s = ImageDecoder.decodeBitmap(ImageDecoder.createSource(c.getContentResolver(), Galerija.uri(id)), (d, info, src) -> {
                int iw = info.getSize().getWidth(), ih = info.getSize().getHeight();
                float k = Math.min(1, Math.max((float) sire / iw, (float) H / ih));
                // vrlo izdužene slike (panorame) ne smiju pojesti memoriju
                k = Math.min(k, (float) Math.sqrt(4.0 * sire * H / ((double) iw * ih)));
                d.setTargetSize(Math.max(1, Math.round(iw * k)), Math.max(1, Math.round(ih * k)));
                d.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
                d.setOnPartialImageListener(e -> true);
            });
            float popuni = Math.max((float) w / s.getWidth(), (float) H / s.getHeight()), cijela = Math.min((float) w / s.getWidth(), (float) H / s.getHeight());
            String f = cfg.optString("fit", "fill");
            // "auto": cijela slika ako bi popunjavanje odsjeklo više od pola
            boolean cijelu = f.equals("whole") || f.equals("auto") && cijela / popuni < .5f;
            // cijela slika se ne pomjera, inače bi joj se sjekle ivice
            int W = cijelu ? w : sire;
            popuni = Math.max((float) W / s.getWidth(), (float) H / s.getHeight());
            Bitmap b = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888);
            Canvas k = new Canvas(b);
            k.drawColor(0xff000000);
            crtaj(k, s, popuni, W, H);
            int jacina = cfg.optInt("blur");
            if (cijelu) { zamuti(b, 70); k.drawColor(0x40000000); crtaj(k, s, cijela, W, H); }
            if (jacina > 0) zamuti(b, jacina);
            int tamno = cfg.optInt("dim");
            if (tamno > 0) k.drawColor(Math.min(230, tamno * 255 / 100) << 24);
            return b;
        } catch (IOException | RuntimeException | OutOfMemoryError e) { return null; }
    }

    private static void crtaj(Canvas k, Bitmap s, float skala, int W, int H) {
        float w = s.getWidth() * skala, h = s.getHeight() * skala, x = (W - w) / 2, y = (H - h) / 2;
        k.drawBitmap(s, null, new RectF(x, y, x + w, y + h), new Paint(Paint.FILTER_BITMAP_FLAG | Paint.DITHER_FLAG));
    }

    /** Zamućenje preko umanjene kopije: brzo i bez dodatnih biblioteka. jacina 1-100 */
    private static void zamuti(Bitmap b, int jacina) {
        float dio = 2 + jacina * .22f;
        int w = Math.max(8, Math.round(b.getWidth() / dio)), h = Math.max(8, Math.round(b.getHeight() / dio));
        Bitmap m = b;
        // umanjuje se korak po korak, inače sitni detalji trepere
        while (m.getWidth() > 2 * w && m.getHeight() > 2 * h) m = Bitmap.createScaledBitmap(m, m.getWidth() / 2, m.getHeight() / 2, true);
        m = Bitmap.createScaledBitmap(m, w, h, true);
        int[] p = new int[w * h], q = new int[w * h];
        m.getPixels(p, 0, w, 0, 0, w, h);
        for (int i = 0; i < 3; i++) { prosjek(p, q, w, h); prosjek(q, p, h, w); }
        Bitmap z = Bitmap.createBitmap(p, w, h, Bitmap.Config.ARGB_8888);
        new Canvas(b).drawBitmap(z, null, new Rect(0, 0, b.getWidth(), b.getHeight()), new Paint(Paint.FILTER_BITMAP_FLAG | Paint.DITHER_FLAG));
    }

    /** Prosjek 5 susjeda po redu; rezultat je transponovan, pa drugi prolaz radi kolone. */
    private static void prosjek(int[] iz, int[] u, int w, int h) {
        for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) {
            int r = 0, g = 0, b = 0;
            for (int d = -2; d <= 2; d++) {
                int c = iz[y * w + Math.max(0, Math.min(w - 1, x + d))];
                r += c >> 16 & 255; g += c >> 8 & 255; b += c & 255;
            }
            u[x * h + y] = 0xff000000 | r / 5 << 16 | g / 5 << 8 | b / 5;
        }
    }
}
