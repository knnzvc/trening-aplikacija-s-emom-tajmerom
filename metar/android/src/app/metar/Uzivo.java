package app.metar;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.opengl.*;
import android.os.*;
import android.view.*;
import android.widget.*;
import com.google.ar.core.*;
import com.google.ar.core.exceptions.*;
import java.io.*;
import java.nio.*;
import java.util.*;
import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;

/** Mjerenje uživo, bez kartice. ARCore iz pokreta telefona i senzora računa prostor u metrima; nišan je na sredini ekrana, a dugme označava jedan pa drugi kraj.
    Kamera i račun idu na GL niti, a na ekran stiže gotova Scena. Slika kamere se ne snima i ne šalje, osim kad korisnik dodirne Pošalji. */
public class Uzivo extends Activity implements GLSurfaceView.Renderer {
    static final int ZUTA = 0xffffd21f, CRNA = 0xff1d1a12, CRVENA = 0xffc3161c, BIJELA = 0xfffffdf3;

    /** Duž u koordinatama ekrana; vidi = false kad je iza kamere. */
    static class Duz { float ax, ay, bx, by, metara; boolean vidi, ziva; }
    static class Scena { List<Duz> duzi = new ArrayList<>(); boolean pogodak, zapoceto; int gotovih; float zadnja = -1; String poruka = ""; }

    private GLSurfaceView gl;
    private Crtez crtez;
    private TextView broj, poruka;
    private Button oznaci, ponisti, posalji;
    private boolean trazenaInstalacija = true, trazenaDozvola;

    private volatile Session sesija;
    private int tekstura, program, sirina = 1, visina = 1;
    private boolean noviProzor;
    private final FloatBuffer ndc = spremi(-1, -1, 1, -1, -1, 1, 1, 1), uv = spremi(0, 0, 0, 0, 0, 0, 0, 0);
    /** Samo GL nit: parovi krajeva, zadnji može čekati drugi kraj. */
    private final List<Anchor> krajevi = new ArrayList<>();
    private volatile boolean hocuTacku;

    static FloatBuffer spremi(float... v) { FloatBuffer b = ByteBuffer.allocateDirect(v.length * 4).order(ByteOrder.nativeOrder()).asFloatBuffer(); b.put(v).position(0); return b; }
    int dp(float v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    /* --- Ekran --- */
    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        gl = new GLSurfaceView(this);
        gl.setPreserveEGLContextOnPause(true);
        gl.setEGLContextClientVersion(2);
        gl.setRenderer(this);
        crtez = new Crtez(this);
        FrameLayout slika = new FrameLayout(this);
        slika.addView(gl);
        slika.addView(crtez);

        poruka = tekst(17, CRNA);
        poruka.setMinLines(2);
        poruka.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        broj = tekst(40, CRNA);
        broj.setTypeface(Typeface.DEFAULT_BOLD);
        oznaci = dugme("Označi početak", true);
        ponisti = dugme("Poništi", false);
        posalji = dugme("Pošalji sliku", false);
        Button nazad = dugme("Nazad", false);
        oznaci.setOnClickListener(new View.OnClickListener() { @Override public void onClick(View v) { hocuTacku = true; v.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY); } });
        ponisti.setOnClickListener(new View.OnClickListener() { @Override public void onClick(View v) {
            gl.queueEvent(new Runnable() { @Override public void run() { if (!krajevi.isEmpty()) krajevi.remove(krajevi.size() - 1).detach(); } });
        } });
        posalji.setOnClickListener(new View.OnClickListener() { @Override public void onClick(View v) { posaljiSliku(); } });
        nazad.setOnClickListener(new View.OnClickListener() { @Override public void onClick(View v) { finish(); } });

        LinearLayout red = new LinearLayout(this);
        for (Button b : new Button[] { nazad, ponisti, posalji }) {
            LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1);
            p.setMargins(red.getChildCount() == 0 ? 0 : dp(8), 0, 0, 0);
            red.addView(b, p);
        }
        LinearLayout dolje = new LinearLayout(this);
        dolje.setOrientation(LinearLayout.VERTICAL);
        dolje.setBackgroundColor(ZUTA);
        dolje.setPadding(dp(14), dp(10), dp(14), dp(12));
        dolje.addView(broj);
        dolje.addView(poruka);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, -2);
        p.setMargins(0, dp(10), 0, dp(8));
        dolje.addView(oznaci, p);
        dolje.addView(red);
        LinearLayout sve = new LinearLayout(this);
        sve.setOrientation(LinearLayout.VERTICAL);
        sve.addView(slika, new LinearLayout.LayoutParams(-1, 0, 1));
        sve.addView(dolje, new LinearLayout.LayoutParams(-1, -2));
        setContentView(sve);
        prikazi(new Scena());
    }

    private TextView tekst(int sp, int boja) { TextView t = new TextView(this); t.setTextSize(sp); t.setTextColor(boja); return t; }
    private Button dugme(String t, boolean glavno) {
        Button b = new Button(this);
        b.setText(t); b.setAllCaps(false); b.setTextSize(glavno ? 20 : 16); b.setTextColor(glavno ? BIJELA : CRNA);
        b.setMinHeight(dp(glavno ? 60 : 48)); b.setPadding(dp(6), dp(4), dp(6), dp(4)); b.setStateListAnimator(null);
        android.graphics.drawable.GradientDrawable g = new android.graphics.drawable.GradientDrawable();
        g.setColor(glavno ? CRNA : ZUTA); g.setCornerRadius(dp(6)); g.setStroke(dp(2), CRNA);
        b.setBackground(new android.graphics.drawable.RippleDrawable(android.content.res.ColorStateList.valueOf(CRVENA), g, null));
        return b;
    }

    /** ARCore griješi centimetar-dva, pa se ni ne piše tačnije: do pola metra na pola centimetra, dalje na centimetar. */
    static String pise(float m) {
        double cm = m * 100;
        if (cm >= 99.5) return String.format(Locale.ROOT, "%.2f m", m).replace('.', ',');
        return (cm < 50 ? String.format(Locale.ROOT, "%.1f", Math.round(cm * 2) / 2.0) : String.valueOf(Math.round(cm))).replace('.', ',') + " cm";
    }

    private void prikazi(Scena s) {
        broj.setText(s.zadnja < 0 ? "–" : "oko " + pise(s.zadnja));
        if (!s.poruka.contentEquals(poruka.getText())) poruka.setText(s.poruka);
        oznaci.setText(s.zapoceto ? "Označi kraj" : "Označi početak");
        ukljuci(oznaci, s.pogodak); ukljuci(ponisti, s.zapoceto || s.gotovih > 0); ukljuci(posalji, s.gotovih > 0);
        crtez.scena = s;
        crtez.invalidate();
    }
    private static void ukljuci(Button b, boolean da) { if (b.isEnabled() != da || b.getAlpha() == 1 != da) { b.setEnabled(da); b.setAlpha(da ? 1 : .4f); } }

    /* --- Dozvola, ARCore, kamera --- */
    @Override protected void onResume() {
        super.onResume();
        if (isFinishing()) return;
        if (checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
            if (!trazenaDozvola) { trazenaDozvola = true; requestPermissions(new String[] { Manifest.permission.CAMERA }, 1); }
            return;
        }
        if (sesija == null) try {
            if (ArCoreApk.getInstance().requestInstall(this, trazenaInstalacija) == ArCoreApk.InstallStatus.INSTALL_REQUESTED) { trazenaInstalacija = false; return; }
            Session s = new Session(this);
            Config c = new Config(s);
            c.setUpdateMode(Config.UpdateMode.LATEST_CAMERA_IMAGE);
            c.setFocusMode(Config.FocusMode.AUTO);
            c.setPlaneFindingMode(Config.PlaneFindingMode.HORIZONTAL_AND_VERTICAL);
            c.setLightEstimationMode(Config.LightEstimationMode.DISABLED);
            if (s.isDepthModeSupported(Config.DepthMode.AUTOMATIC)) c.setDepthMode(Config.DepthMode.AUTOMATIC);
            s.configure(c);
            sesija = s;
        } catch (UnavailableUserDeclinedInstallationException e) { kraj("Za mjerenje uživo treba Googleov dodatak „Google Play usluge za AR“."); return; }
        catch (UnavailableDeviceNotCompatibleException e) { kraj("Ovaj telefon nema podršku za mjerenje uživo. Mjeri sa slike, uz karticu."); return; }
        catch (UnavailableException | RuntimeException e) { kraj("Mjerenje uživo se ne može pokrenuti. Ažuriraj „Google Play usluge za AR“ i probaj opet."); return; }
        try { sesija.resume(); } catch (CameraNotAvailableException | RuntimeException e) { kraj("Kamera je zauzeta. Zatvori druge aplikacije koje je koriste."); return; }
        noviProzor = true;
        gl.onResume();
    }
    private void kraj(String t) { Toast.makeText(this, t, Toast.LENGTH_LONG).show(); finish(); }

    @Override public void onRequestPermissionsResult(int kod, String[] p, int[] r) {
        if (checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) kraj("Bez dozvole za kameru nema mjerenja uživo. Dozvola se uključuje u postavkama telefona.");
    }
    @Override protected void onPause() {
        super.onPause();
        gl.onPause(); // prvo GL nit, da ne traži sliku od zaustavljene kamere
        if (sesija != null) sesija.pause();
    }
    @Override protected void onDestroy() { if (sesija != null) { sesija.close(); sesija = null; } super.onDestroy(); }

    /* --- GL nit --- */
    @Override public void onSurfaceCreated(GL10 x, EGLConfig c) {
        int[] t = new int[1];
        GLES20.glGenTextures(1, t, 0);
        tekstura = t[0];
        int v = GLES11Ext.GL_TEXTURE_EXTERNAL_OES;
        GLES20.glBindTexture(v, tekstura);
        GLES20.glTexParameteri(v, GLES20.GL_TEXTURE_WRAP_S, GLES20.GL_CLAMP_TO_EDGE);
        GLES20.glTexParameteri(v, GLES20.GL_TEXTURE_WRAP_T, GLES20.GL_CLAMP_TO_EDGE);
        GLES20.glTexParameteri(v, GLES20.GL_TEXTURE_MIN_FILTER, GLES20.GL_LINEAR);
        GLES20.glTexParameteri(v, GLES20.GL_TEXTURE_MAG_FILTER, GLES20.GL_LINEAR);
        program = GLES20.glCreateProgram();
        GLES20.glAttachShader(program, sjencar(GLES20.GL_VERTEX_SHADER, "attribute vec4 p;attribute vec2 t;varying vec2 v;void main(){gl_Position=p;v=t;}"));
        GLES20.glAttachShader(program, sjencar(GLES20.GL_FRAGMENT_SHADER, "#extension GL_OES_EGL_image_external : require\nprecision mediump float;varying vec2 v;uniform samplerExternalOES s;void main(){gl_FragColor=texture2D(s,v);}"));
        GLES20.glLinkProgram(program);
        noviProzor = true;
    }
    private static int sjencar(int vrsta, String kod) { int s = GLES20.glCreateShader(vrsta); GLES20.glShaderSource(s, kod); GLES20.glCompileShader(s); return s; }
    @Override public void onSurfaceChanged(GL10 x, int w, int h) { GLES20.glViewport(0, 0, w, h); sirina = w; visina = h; noviProzor = true; }

    @Override public void onDrawFrame(GL10 x) {
        GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT);
        Session s = sesija;
        if (s == null) return;
        final Scena scena = new Scena();
        try {
            if (noviProzor) { noviProzor = false; s.setDisplayGeometry(getWindowManager().getDefaultDisplay().getRotation(), sirina, visina); }
            s.setCameraTextureName(tekstura);
            Frame f = s.update();
            if (f.getTimestamp() == 0) return; // kamera se tek pali
            pozadina(f);
            izmjeri(f, scena);
        } catch (CameraNotAvailableException e) { scena.poruka = "Kamera nije dostupna. Vrati se nazad i probaj opet."; }
        catch (RuntimeException e) { return; } // ovaj kadar se preskače
        runOnUiThread(new Runnable() { @Override public void run() { if (!isFinishing()) prikazi(scena); } });
    }

    private void pozadina(Frame f) {
        ndc.position(0); uv.position(0);
        f.transformCoordinates2d(Coordinates2d.OPENGL_NORMALIZED_DEVICE_COORDINATES, ndc, Coordinates2d.TEXTURE_NORMALIZED, uv);
        ndc.position(0); uv.position(0);
        GLES20.glUseProgram(program);
        GLES20.glActiveTexture(GLES20.GL_TEXTURE0);
        GLES20.glBindTexture(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, tekstura);
        GLES20.glUniform1i(GLES20.glGetUniformLocation(program, "s"), 0);
        int p = GLES20.glGetAttribLocation(program, "p"), t = GLES20.glGetAttribLocation(program, "t");
        GLES20.glVertexAttribPointer(p, 2, GLES20.GL_FLOAT, false, 0, ndc);
        GLES20.glVertexAttribPointer(t, 2, GLES20.GL_FLOAT, false, 0, uv);
        GLES20.glEnableVertexAttribArray(p); GLES20.glEnableVertexAttribArray(t);
        GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);
        GLES20.glDisableVertexAttribArray(p); GLES20.glDisableVertexAttribArray(t);
    }

    private void izmjeri(Frame f, Scena s) {
        Camera k = f.getCamera();
        boolean trazi = hocuTacku;
        hocuTacku = false;
        boolean radi = k.getTrackingState() == TrackingState.TRACKING;
        HitResult h = radi ? pogodak(f) : null;
        if (trazi && h != null) krajevi.add(h.createAnchor());
        s.pogodak = h != null;
        s.zapoceto = krajevi.size() % 2 == 1;
        s.gotovih = krajevi.size() / 2;
        float[] cilj = h == null ? null : h.getHitPose().getTranslation(), pv = new float[16];
        if (radi) {
            float[] v = new float[16], p = new float[16];
            k.getViewMatrix(v, 0);
            k.getProjectionMatrix(p, 0, .05f, 100f);
            Matrix.multiplyMM(pv, 0, p, 0, v, 0);
        }
        for (int i = 0; i < krajevi.size(); i += 2) {
            boolean ziva = i + 1 == krajevi.size();
            float[] a = krajevi.get(i).getPose().getTranslation(), b = ziva ? cilj : krajevi.get(i + 1).getPose().getTranslation();
            if (b == null) { s.zadnja = -1; continue; }
            Duz d = new Duz();
            d.ziva = ziva;
            d.metara = s.zadnja = (float) Math.sqrt((a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1]) + (a[2] - b[2]) * (a[2] - b[2]));
            d.vidi = radi && naEkran(pv, a, b, d, sirina, visina);
            s.duzi.add(d);
        }
        if (!radi) s.poruka = razlog(k.getTrackingFailureReason());
        else if (h == null) s.poruka = "Polako pomjeraj telefon iznad predmeta dok se nišan ne oboji žuto.";
        else if (h.getDistance() > 3) s.poruka = "Priđi bliže, izdaleka je mjera gruba.";
        else s.poruka = s.zapoceto ? "Dovedi nišan na drugi kraj i označi." : s.gotovih > 0 ? "Izmjereno. Za novu mjeru označi novi početak." : "Dovedi nišan na jedan kraj predmeta i označi.";
    }

    /** Prvo što zraka iz nišana pogodi. Dubina je nemirnija od ravni, pa ako je ravan tik iza nje, važi ravan. */
    private HitResult pogodak(Frame f) {
        HitResult prvi = null;
        for (HitResult h : f.hitTest(sirina / 2f, visina / 2f)) {
            Trackable t = h.getTrackable();
            if (t.getTrackingState() != TrackingState.TRACKING) continue;
            boolean ravan = t instanceof Plane && ((Plane) t).isPoseInPolygon(h.getHitPose());
            boolean tacka = t instanceof DepthPoint || t instanceof Point && ((Point) t).getOrientationMode() == Point.OrientationMode.ESTIMATED_SURFACE_NORMAL;
            if (!ravan && !tacka) continue;
            if (prvi == null) { if (ravan) return h; prvi = h; }
            else if (ravan && h.getDistance() - prvi.getDistance() < Math.max(.02f, .03f * prvi.getDistance())) return h;
        }
        return prvi;
    }

    /** Duž iz prostora na ekran; dio iza kamere se odsiječe. */
    static boolean naEkran(float[] pv, float[] a, float[] b, Duz d, int w, int h) {
        float[] p = tacka(pv, a), q = tacka(pv, b);
        float blizu = .05f;
        if (p[2] < blizu && q[2] < blizu) return false;
        if (p[2] < blizu) p = izmedju(q, p, (q[2] - blizu) / (q[2] - p[2])); else if (q[2] < blizu) q = izmedju(p, q, (p[2] - blizu) / (p[2] - q[2]));
        d.ax = (p[0] / p[2] + 1) / 2 * w; d.ay = (1 - p[1] / p[2]) / 2 * h;
        d.bx = (q[0] / q[2] + 1) / 2 * w; d.by = (1 - q[1] / q[2]) / 2 * h;
        return true;
    }
    private static float[] tacka(float[] m, float[] p) { float[] r = new float[3]; for (int i = 0; i < 3; i++) { int j = i == 2 ? 3 : i; r[i] = m[j] * p[0] + m[4 + j] * p[1] + m[8 + j] * p[2] + m[12 + j]; } return r; }
    private static float[] izmedju(float[] a, float[] b, float t) { return new float[] { a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t }; }

    static String razlog(TrackingFailureReason r) {
        switch (r) {
            case INSUFFICIENT_LIGHT: return "Premračno je. Upali svjetlo ili priđi prozoru.";
            case EXCESSIVE_MOTION: return "Prebrzo. Pomjeraj telefon sporije.";
            case INSUFFICIENT_FEATURES: return "Podloga je previše jednolična. Usmjeri kameru i na nešto sa šarama ili ivicama.";
            case CAMERA_UNAVAILABLE: return "Kameru koristi druga aplikacija.";
            default: return "Polako pomjeraj telefon lijevo-desno da kamera upozna prostor.";
        }
    }

    /* --- Slika s mjerama --- */
    private void posaljiSliku() {
        final Bitmap b = Bitmap.createBitmap(gl.getWidth(), gl.getHeight(), Bitmap.Config.ARGB_8888);
        final Scena s = crtez.scena;
        PixelCopy.request(gl, b, new PixelCopy.OnPixelCopyFinishedListener() { @Override public void onPixelCopyFinished(int ishod) {
            boolean ok = ishod == PixelCopy.SUCCESS;
            if (ok) {
                crtez.crtaj(new Canvas(b), s, false);
                try (OutputStream o = new FileOutputStream(Slika.fajl(Uzivo.this, Slika.MJERE))) { ok = b.compress(Bitmap.CompressFormat.JPEG, 90, o); } catch (IOException e) { ok = false; }
            }
            if (ok) Slika.posalji(Uzivo.this); else Toast.makeText(Uzivo.this, "Slika nije spremljena. Probaj opet.", Toast.LENGTH_LONG).show();
        } }, new Handler(Looper.getMainLooper()));
    }

    /** Mjere i nišan preko slike kamere. */
    class Crtez extends View {
        Scena scena = new Scena();
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        Crtez(Context c) { super(c); }
        @Override protected void onDraw(Canvas c) { crtaj(c, scena, true); }

        void crtaj(Canvas c, Scena s, boolean nisan) {
            p.setStrokeCap(Paint.Cap.ROUND);
            for (Duz d : s.duzi) {
                if (!d.vidi || d.ziva && !nisan) continue;
                float L = Math.max(1, (float) Math.hypot(d.bx - d.ax, d.by - d.ay)), nx = (d.ay - d.by) / L * dp(10), ny = (d.bx - d.ax) / L * dp(10);
                for (int i = 0; i < 2; i++) {
                    p.setColor(i == 0 ? CRNA : d.ziva ? 0xffff3b30 : ZUTA);
                    p.setStrokeWidth(dp(i == 0 ? 6 : 3));
                    c.drawLine(d.ax, d.ay, d.bx, d.by, p);
                    c.drawLine(d.ax - nx, d.ay - ny, d.ax + nx, d.ay + ny, p);
                    c.drawLine(d.bx - nx, d.by - ny, d.bx + nx, d.by + ny, p);
                }
            }
            for (Duz d : s.duzi) if (d.vidi && !d.ziva) natpis(c, pise(d.metara), (d.ax + d.bx) / 2, (d.ay + d.by) / 2 - dp(24));
            if (!nisan) return;
            float x = getWidth() / 2f, y = getHeight() / 2f;
            p.setStyle(Paint.Style.STROKE);
            for (int i = 0; i < 2; i++) { p.setColor(i == 0 ? CRNA : s.pogodak ? ZUTA : 0xffb9bec0); p.setStrokeWidth(dp(i == 0 ? 6 : 3)); c.drawCircle(x, y, dp(20), p); }
            p.setStyle(Paint.Style.FILL);
            p.setColor(CRNA); c.drawCircle(x, y, dp(4), p);
            p.setColor(s.pogodak ? ZUTA : 0xffb9bec0); c.drawCircle(x, y, dp(2.5f), p);
        }
        private void natpis(Canvas c, String t, float x, float y) {
            p.setTypeface(Typeface.DEFAULT_BOLD); p.setTextSize(dp(18)); p.setTextAlign(Paint.Align.CENTER);
            float w = p.measureText(t) / 2 + dp(9), h = dp(15);
            p.setColor(ZUTA); c.drawRoundRect(x - w, y - h, x + w, y + h, dp(4), dp(4), p);
            p.setColor(CRNA); c.drawText(t, x, y + dp(6.5f), p);
        }
    }
}
