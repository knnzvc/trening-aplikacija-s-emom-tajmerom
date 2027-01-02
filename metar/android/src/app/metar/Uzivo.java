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
    /** Gotova mjera. Oba kraja vise o istom sidru, pa se dužina više ne mijenja ni kad ARCore popravlja svoju sliku prostora. */
    static class Mjera { Anchor sidro; float[] a = new float[3], b; float metara; }
    /** Izmjerena daljina: meta je zapisana prema sidru na mjestu s kojeg je gađana. */
    static class Meta { Anchor sidro; float[] p; float metara; }
    /** Pravac dodira: odakle i kuda, prema sidru na tom mjestu. */
    static class Zraka { Anchor sidro; float[] smjer; float greska; }
    static class Znak { float x, y; String tekst; }
    static class Scena { List<Duz> duzi = new ArrayList<>(); List<Znak> znakovi = new ArrayList<>(); String broj; boolean daljina; boolean pogodak, miran, ceka, postavljeno, zapoceto; int gotovih; float zadnja = -1; String poruka = ""; }

    private GLSurfaceView gl;
    private Crtez crtez;
    private TextView broj, poruka;
    private Button oznaci, ponisti, posalji;
    private boolean trazenaInstalacija = true, trazenaDozvola;

    private volatile Session sesija;
    private int tekstura, program, sirina = 1, visina = 1;
    private boolean noviProzor;
    private final FloatBuffer ndc = spremi(-1, -1, 1, -1, -1, 1, 1, 1), uv = spremi(0, 0, 0, 0, 0, 0, 0, 0);
    private volatile boolean rezimDaljina;
    private Button rDuzina, rDaljina;
    /** Dodir koji čeka obradu: x i y na ekranu i greška prsta u pikselima. */
    private volatile float[] dodir;

    /* Samo GL nit */
    private static final int KADROVA = 9;
    private final List<Meta> mete = new ArrayList<>();
    private Zraka prva, gadjana;
    private final List<Float> daljine = new ArrayList<>();
    private int kadar;
    private String napomena = "";
    private final List<Mjera> mjere = new ArrayList<>();
    private Anchor pocetak;
    private final Smirivac smirivac = new Smirivac();
    /** Površina na kojoj je nišan: ravan, ili DUBINA. Druga važi tek kad je nišan na njoj nekoliko kadrova zaredom. */
    private static final Object DUBINA = new Object();
    private Object povrsina, nova;
    private int novaPuta, bezPogotka;
    private float daljina, prikazano = -1;
    private long zadnjiKadar, cekaOd;
    private int linije;
    private float zumKadra = 1;
    private volatile boolean hocuTacku, bezZive;
    /** Uvećanje slike oko nišana. ARCore prati prostor samo glavnom kamerom, pa je ovo digitalni zum: pomaže da se kraj tačno pogodi. */
    private volatile float zum = 1;
    static final float NAJVECI_ZUM = 8;
    private final Button[] zumovi = new Button[3];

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
        LinearLayout z = new LinearLayout(this);
        for (int i = 0; i < 3; i++) {
            final int koliko = 1 << i;
            Button b = zumovi[i] = dugme(koliko + "×", false);
            b.setContentDescription("Zum " + koliko + " puta");
            b.setMinWidth(0); b.setMinimumWidth(0);
            b.setOnClickListener(new View.OnClickListener() { @Override public void onClick(View v) { zumiraj(koliko); } });
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(56), dp(48));
            lp.setMargins(dp(4), 0, dp(4), 0);
            z.addView(b, lp);
        }
        slika.addView(z, new FrameLayout.LayoutParams(-2, -2, Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL));
        z.setPadding(0, 0, 0, dp(12));
        final ScaleGestureDetector prsti = new ScaleGestureDetector(this, new ScaleGestureDetector.SimpleOnScaleGestureListener() {
            @Override public boolean onScale(ScaleGestureDetector d) { zumiraj(zum * d.getScaleFactor()); return true; }
        });
        final GestureDetector kratko = new GestureDetector(this, new GestureDetector.SimpleOnGestureListener() {
            @Override public boolean onSingleTapUp(MotionEvent e) { if (rezimDaljina) dodir = new float[] { e.getX(), e.getY(), dp(5) }; return true; }
        });
        crtez.setOnTouchListener(new View.OnTouchListener() { @Override public boolean onTouch(View v, MotionEvent e) { prsti.onTouchEvent(e); if (!prsti.isInProgress()) kratko.onTouchEvent(e); return true; } });
        zumiraj(1);
        LinearLayout rezim = new LinearLayout(this);
        rDuzina = dugme("Dužina", false); rDaljina = dugme("Daljina", false);
        for (final Button b : new Button[] { rDuzina, rDaljina }) {
            b.setOnClickListener(new View.OnClickListener() { @Override public void onClick(View v) { rezim(b == rDaljina); } });
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(112), dp(48));
            lp.setMargins(dp(4), 0, dp(4), 0);
            rezim.addView(b, lp);
        }
        rezim.setPadding(0, dp(12), 0, 0);
        slika.addView(rezim, new FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.CENTER_HORIZONTAL));

        poruka = tekst(17, CRNA);
        poruka.setMinLines(2);
        poruka.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        broj = tekst(40, CRNA);
        broj.setTypeface(Typeface.DEFAULT_BOLD);
        oznaci = dugme("Označi početak", true);
        ponisti = dugme("Poništi", false);
        posalji = dugme("Pošalji sliku", false);
        Button nazad = dugme("Nazad", false);
        oznaci.setOnClickListener(new View.OnClickListener() { @Override public void onClick(View v) { if (rezimDaljina) dodir = new float[] { sirina / 2f, visina / 2f, 5 }; else hocuTacku = true; } });
        ponisti.setOnClickListener(new View.OnClickListener() { @Override public void onClick(View v) {
            gl.queueEvent(new Runnable() { @Override public void run() { 
                cekaOd = 0; prikazano = -1;
                if (rezimDaljina) {
                    napomena = "";
                    if (gadjana != null || prva != null) odustani(); else if (!mete.isEmpty()) mete.remove(mete.size() - 1).sidro.detach();
                    return;
                }
                if (pocetak != null) { pocetak.detach(); pocetak = null; }
                else if (!mjere.isEmpty()) { Mjera m = mjere.remove(mjere.size() - 1); pocetak = m.sidro; } // ostaje prvi kraj, drugi se bira ponovo
             } });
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
        rezim(state == null ? getIntent().getBooleanExtra("daljina", false) : state.getBoolean("daljina"));
        prikazi(new Scena());
    }

    @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); b.putBoolean("daljina", rezimDaljina); }
    private void rezim(boolean daljina) {
        rezimDaljina = daljina; dodir = null; hocuTacku = false;
        izabrano(rDuzina, !daljina); izabrano(rDaljina, daljina);
    }
    private static void izabrano(Button b, boolean da) {
        ((android.graphics.drawable.GradientDrawable) ((android.graphics.drawable.RippleDrawable) b.getBackground()).getDrawable(0)).setColor(da ? CRNA : ZUTA);
        b.setTextColor(da ? BIJELA : CRNA);
        b.setSelected(da);
    }
    private void zumiraj(float z) {
        zum = Math.max(1, Math.min(NAJVECI_ZUM, z));
        for (int i = 0; i < 3; i++) {
            izabrano(zumovi[i], Math.abs(zum - (1 << i)) < .05f);
        }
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
        broj.setText(s.broj != null ? s.broj : s.zadnja < 0 ? "–" : "oko " + pise(s.zadnja));
        if (!s.poruka.contentEquals(poruka.getText())) poruka.setText(s.poruka);
        if (s.postavljeno) oznaci.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS);
        String t = s.ceka ? "Drži mirno…" : s.daljina ? "Izmjeri do nišana" : s.zapoceto ? "Označi kraj" : "Označi početak";
        if (!t.contentEquals(oznaci.getText())) oznaci.setText(t);
        ukljuci(oznaci, s.pogodak && !s.ceka); ukljuci(ponisti, s.zapoceto || s.gotovih > 0); ukljuci(posalji, s.gotovih > 0);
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
        gl.queueEvent(new Runnable() { @Override public void run() { smirivac.ponovo(); povrsina = null; cekaOd = 0; odustani(); } });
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
        program = program("attribute vec4 p;attribute vec2 t;varying vec2 v;void main(){gl_Position=p;v=t;}",
            "#extension GL_OES_EGL_image_external : require\nprecision mediump float;varying vec2 v;uniform samplerExternalOES s;void main(){gl_FragColor=texture2D(s,v);}");
        // v.x je udaljenost od sredine linije, v.y pola debljine, u pikselima; ivica se ublaži da nije nazubljena
        linije = program("attribute vec4 p;attribute vec2 t;varying vec2 v;void main(){gl_Position=p;v=t;}",
            "precision mediump float;varying vec2 v;uniform vec4 b;void main(){gl_FragColor=vec4(b.rgb,clamp(v.y-abs(v.x),0.0,1.0));}");
        noviProzor = true;
    }
    private static int program(String vrh, String tacka) {
        int p = GLES20.glCreateProgram();
        GLES20.glAttachShader(p, sjencar(GLES20.GL_VERTEX_SHADER, vrh));
        GLES20.glAttachShader(p, sjencar(GLES20.GL_FRAGMENT_SHADER, tacka));
        GLES20.glLinkProgram(p);
        return p;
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
            zumKadra = zum; // ista vrijednost za sliku i linije
            pozadina(f);
            if (rezimDaljina) daljinomjer(s, f, scena); else izmjeri(s, f, scena);
            for (Duz d : scena.duzi) if (d.vidi && !(d.ziva && bezZive)) nacrtaj(d);
            for (Znak z : scena.znakovi) krst(z.x, z.y); // u istom kadru kad i slika, da linije ne plivaju po njoj
        } catch (CameraNotAvailableException e) { scena.poruka = "Kamera nije dostupna. Vrati se nazad i probaj opet."; }
        catch (RuntimeException e) { pozadina(null); return; } // ovaj kadar se preskače, a ostaje zadnja slika
        runOnUiThread(new Runnable() { @Override public void run() { if (!isFinishing()) prikazi(scena); } });
    }

    private void pozadina(Frame f) {
        ndc.position(0); uv.position(0);
        float z = 1 / zumKadra; // uvećanje: preko cijelog ekrana ide samo sredina slike
        if (f != null) f.transformCoordinates2d(Coordinates2d.OPENGL_NORMALIZED_DEVICE_COORDINATES, spremi(-z, -z, z, -z, -z, z, z, z), Coordinates2d.TEXTURE_NORMALIZED, uv);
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

    /** Linija s crticama na krajevima, crna ivica pa boja. */
    private void nacrtaj(Duz d) {
        float L = Math.max(1, (float) Math.hypot(d.bx - d.ax, d.by - d.ay)), nx = (d.ay - d.by) / L * dp(10), ny = (d.bx - d.ax) / L * dp(10);
        GLES20.glUseProgram(linije);
        GLES20.glEnable(GLES20.GL_BLEND);
        GLES20.glBlendFunc(GLES20.GL_SRC_ALPHA, GLES20.GL_ONE_MINUS_SRC_ALPHA);
        for (int i = 0; i < 2; i++) {
            int b = i == 0 ? CRNA : d.ziva ? 0xffff3b30 : ZUTA;
            float h = dp(i == 0 ? 6 : 3) / 2f;
            GLES20.glUniform4f(GLES20.glGetUniformLocation(linije, "b"), (b >> 16 & 255) / 255f, (b >> 8 & 255) / 255f, (b & 255) / 255f, 1);
            potez(d.ax, d.ay, d.bx, d.by, h);
            potez(d.ax - nx, d.ay - ny, d.ax + nx, d.ay + ny, h);
            potez(d.bx - nx, d.by - ny, d.bx + nx, d.by + ny, h);
        }
        GLES20.glDisable(GLES20.GL_BLEND);
    }
    /** Izmjerena meta: krst s prazninom u sredini, da se vidi šta je gađano. */
    private void krst(float x, float y) {
        GLES20.glUseProgram(linije);
        GLES20.glEnable(GLES20.GL_BLEND);
        GLES20.glBlendFunc(GLES20.GL_SRC_ALPHA, GLES20.GL_ONE_MINUS_SRC_ALPHA);
        for (int i = 0; i < 2; i++) {
            int b = i == 0 ? CRNA : ZUTA;
            GLES20.glUniform4f(GLES20.glGetUniformLocation(linije, "b"), (b >> 16 & 255) / 255f, (b >> 8 & 255) / 255f, (b & 255) / 255f, 1);
            for (int j = -1; j < 2; j += 2) {
                potez(x + j * dp(5), y, x + j * dp(15), y, dp(i == 0 ? 6 : 3) / 2f);
                potez(x, y + j * dp(5), x, y + j * dp(15), dp(i == 0 ? 6 : 3) / 2f);
            }
        }
        GLES20.glDisable(GLES20.GL_BLEND);
    }
    private void potez(float ax, float ay, float bx, float by, float h) {
        float[] q = cetverougao(ax, ay, bx, by, h + .5f, sirina, visina);
        int p = GLES20.glGetAttribLocation(linije, "p"), t = GLES20.glGetAttribLocation(linije, "t");
        GLES20.glVertexAttribPointer(p, 2, GLES20.GL_FLOAT, false, 0, spremi(q));
        GLES20.glVertexAttribPointer(t, 2, GLES20.GL_FLOAT, false, 0, spremi(-h - .5f, h + .5f, h + .5f, h + .5f, -h - .5f, h + .5f, h + .5f, h + .5f));
        GLES20.glEnableVertexAttribArray(p); GLES20.glEnableVertexAttribArray(t);
        GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);
        GLES20.glDisableVertexAttribArray(p); GLES20.glDisableVertexAttribArray(t);
    }
    /** Uglovi linije debljine 2h, iz piksela ekrana u GL koordinate. */
    static float[] cetverougao(float ax, float ay, float bx, float by, float h, int w, int v) {
        float L = Math.max(.001f, (float) Math.hypot(bx - ax, by - ay)), ux = (bx - ax) / L * h, uy = (by - ay) / L * h;
        float[] q = { ax - ux + uy, ay - uy - ux, ax - ux - uy, ay - uy + ux, bx + ux + uy, by + uy - ux, bx + ux - uy, by + uy + ux };
        for (int i = 0; i < 8; i += 2) { q[i] = q[i] / w * 2 - 1; q[i + 1] = 1 - q[i + 1] / v * 2; }
        return q;
    }

    /* --- Daljinomjer --- */
    private void odustani() {
        if (prva != null) prva.sidro.detach();
        if (gadjana != null) gadjana.sidro.detach();
        prva = gadjana = null;
        daljine.clear();
    }
    private void daljinomjer(Session ses, Frame f, Scena s) {
        Camera k = f.getCamera();
        boolean radi = k.getTrackingState() == TrackingState.TRACKING;
        float[] v = new float[16], p = new float[16], pv = new float[16], d = dodir;
        dodir = null;
        s.daljina = true;
        if (radi) {
            k.getViewMatrix(v, 0);
            k.getProjectionMatrix(p, 0, .05f, 1000f);
            Matrix.multiplyMM(pv, 0, p, 0, v, 0);
            uvecaj(pv, zumKadra);
            if (d != null && gadjana == null) {
                Pose mjesto = k.getDisplayOrientedPose();
                gadjana = new Zraka();
                gadjana.sidro = ses.createAnchor(mjesto);
                gadjana.smjer = Daljina.pravac(p, zumKadra, d[0] / sirina * 2 - 1, 1 - d[1] / visina * 2);
                gadjana.greska = (float) Math.hypot(Daljina.PRACENJE, d[2] / (p[0] * sirina / 2 * zumKadra)); // zum smanjuje grešku prsta
                daljine.clear(); kadar = 0; napomena = "";
            }
            if (gadjana != null && f.getTimestamp() != zadnjiKadar) {
                // Ruka se za to vrijeme malo pomjeri, pa se svaki put gađa isto mjesto u prostoru, a ne ista tačka ekrana
                float do_ = daljine.isEmpty() ? 4 : daljine.get(daljine.size() - 1);
                Duz e = new Duz();
                float[] cilj = gadjana.sidro.getPose().transformPoint(puta(gadjana.smjer, do_)), o = gadjana.sidro.getPose().getTranslation();
                if (naEkran(pv, cilj, cilj, e, sirina, visina)) {
                    HitResult h = prviPogodak(f, sirina / 2f + (e.ax - sirina / 2f) / zumKadra, visina / 2f + (e.ay - visina / 2f) / zumKadra);
                    if (h != null) daljine.add(Smirivac.razmak(o, h.getHitPose().getTranslation()));
                }
                if (++kadar >= KADROVA) { zavrsi(); s.postavljeno = true; }
            }
            zadnjiKadar = f.getTimestamp();
        } else if (gadjana != null) { gadjana.sidro.detach(); gadjana = null; }

        for (Meta m : mete) {
            s.broj = "oko " + Daljina.pise(m.metara);
            float[] q = m.sidro.getPose().transformPoint(m.p);
            Duz e = new Duz();
            if (!radi || !naEkran(pv, q, q, e, sirina, visina)) continue;
            Znak z = new Znak();
            z.x = e.ax; z.y = e.ay; z.tekst = Daljina.pise(m.metara);
            s.znakovi.add(z);
        }
        if (s.broj == null || prva != null) s.broj = "–";
        s.pogodak = s.miran = radi;
        s.ceka = gadjana != null;
        s.zapoceto = prva != null;
        s.gotovih = mete.size();
        if (!radi) { s.poruka = razlog(k.getTrackingFailureReason()); return; }
        if (prva != null) {
            Pose o = prva.sidro.getPose();
            // Sa strane se prvi pravac vidi kao crta: isto mjesto je negdje na njoj
            dodaj(s, pv, o.transformPoint(puta(prva.smjer, 3)), o.transformPoint(puta(prva.smjer, 500)), 0, true, true);
            float korak = Smirivac.razmak(o.getTranslation(), k.getPose().getTranslation());
            s.poruka = (napomena.isEmpty() ? "Daleko je. Zakorači u stranu pa dodirni isto mjesto, ono je na crvenoj crti." : napomena) + " Pomak: " + pise(korak);
        } else s.poruka = s.ceka ? "Mjerim…" : !napomena.isEmpty() ? napomena : "Zumiraj i dodirni mjesto do kojeg mjeriš.";
    }
    private static float[] puta(float[] a, float t) { return new float[] { a[0] * t, a[1] * t, a[2] * t }; }

    private void zavrsi() {
        Zraka z = gadjana;
        gadjana = null;
        Daljina r = Daljina.izbliza(daljine, KADROVA);
        daljine.clear();
        if (!r.valja) {
            if (prva == null) { prva = z; napomena = ""; return; }
            Pose a = prva.sidro.getPose(), b = z.sidro.getPose();
            r = Daljina.izDva(a.getTranslation(), a.rotateVector(prva.smjer), prva.greska, b.getTranslation(), b.rotateVector(z.smjer), z.greska);
            if (!r.valja || r.drugoMjesto(prva.greska, z.greska)) {
                napomena = r.valja ? "Drugi dodir nije na istom mjestu. Zumiraj i dodirni ponovo." : "Premali pomak za ovu daljinu. Zakorači još u stranu pa dodirni isto mjesto.";
                z.sidro.detach();
                return;
            }
        }
        if (prva != null) { prva.sidro.detach(); prva = null; }
        Meta m = new Meta();
        m.sidro = z.sidro; m.p = puta(z.smjer, r.metara); m.metara = r.metara;
        mete.add(m);
        napomena = "Od telefona do oznake. Moguća greška: " + Daljina.pise(r.greska) + ".";
    }
    private HitResult prviPogodak(Frame f, float x, float y) {
        HitResult dubina = null, ravan = null;
        for (HitResult h : f.hitTest(x, y)) {
            Trackable t = h.getTrackable();
            if (t.getTrackingState() != TrackingState.TRACKING) continue;
            if (t instanceof Plane) { if (ravan == null && ((Plane) t).isPoseInPolygon(h.getHitPose())) ravan = h; }
            else if (dubina == null && dubinska(t)) dubina = h;
        }
        return ravan == null || dubina != null && dubina.getDistance() < ravan.getDistance() - tolerancija(ravan) ? dubina : ravan;
    }
    private static boolean dubinska(Trackable t) { return t instanceof DepthPoint || t instanceof Point && ((Point) t).getOrientationMode() == Point.OrientationMode.ESTIMATED_SURFACE_NORMAL; }

    private void izmjeri(Session ses, Frame f, Scena s) {
        Camera k = f.getCamera();
        boolean radi = k.getTrackingState() == TrackingState.TRACKING;
        if (!radi) { smirivac.ponovo(); povrsina = null; cekaOd = 0; hocuTacku = false; }
        else if (f.getTimestamp() != zadnjiKadar) { // ekran je brži od kamere: isti kadar se ne broji dva puta
            zadnjiKadar = f.getTimestamp();
            uzorak(f);
        }
        float[] cilj = radi && povrsina != null ? smirivac.tacka() : null;
        s.pogodak = cilj != null;
        s.miran = s.pogodak && smirivac.miran(daljina);
        long sad = SystemClock.elapsedRealtime();
        if (hocuTacku) { hocuTacku = false; if (s.pogodak) cekaOd = sad; }
        if (!s.pogodak) cekaOd = 0;
        // Miran nišan se označi odmah, iz uzoraka od prije dodira. Inače se čeka da se ruka smiri, najviše sekundu i po.
        if (cekaOd > 0 && (s.miran || sad - cekaOd > 1500)) { cekaOd = 0; oznaciTacku(ses, smirivac.medijana()); s.postavljeno = true; }
        s.ceka = cekaOd > 0;
        s.zapoceto = pocetak != null;
        s.gotovih = mjere.size();

        float[] pv = new float[16];
        if (radi) {
            float[] v = new float[16], p = new float[16];
            k.getViewMatrix(v, 0);
            k.getProjectionMatrix(p, 0, .05f, 100f);
            Matrix.multiplyMM(pv, 0, p, 0, v, 0);
            uvecaj(pv, zumKadra);
        }
        for (Mjera m : mjere) {
            Pose o = m.sidro.getPose();
            dodaj(s, pv, o.transformPoint(m.a), o.transformPoint(m.b), m.metara, false, radi);
            s.zadnja = m.metara;
        }
        if (pocetak != null) {
            if (cilj == null) s.zadnja = prikazano; // kratak prekid ne briše broj
            else {
                float[] a = pocetak.getPose().getTranslation();
                s.zadnja = prikazano = Smirivac.ljepljivo(prikazano, Smirivac.razmak(a, cilj));
                dodaj(s, pv, a, cilj, prikazano, true, radi);
            }
        }
        if (!radi) s.poruka = razlog(k.getTrackingFailureReason());
        else if (cilj == null) s.poruka = "Polako pomjeraj telefon iznad predmeta dok kamera ne nađe podlogu.";
        else if (s.ceka) s.poruka = "Drži nišan na istom mjestu.";
        else if (daljina > 3) s.poruka = "Priđi bliže, izdaleka je mjera gruba i uz zum.";
        else s.poruka = s.zapoceto ? "Dovedi nišan na drugi kraj i označi." : s.gotovih > 0 ? "Izmjereno. Za novu mjeru označi novi početak." : "Dovedi nišan na jedan kraj predmeta i označi.";
    }
    private void dodaj(Scena s, float[] pv, float[] a, float[] b, float metara, boolean ziva, boolean radi) {
        Duz d = new Duz();
        d.ziva = ziva; d.metara = metara;
        d.vidi = radi && naEkran(pv, a, b, d, sirina, visina);
        s.duzi.add(d);
    }
    private void oznaciTacku(Session ses, float[] p) {
        prikazano = -1;
        if (pocetak == null) { pocetak = ses.createAnchor(Pose.makeTranslation(p)); return; }
        Mjera m = new Mjera();
        m.sidro = pocetak;
        m.b = pocetak.getPose().inverse().transformPoint(p);
        m.metara = Smirivac.razmak(m.a, m.b);
        pocetak = null;
        mjere.add(m);
    }

    /** Jedan kadar kamere: gdje nišan gađa i na kojoj površini. */
    private void uzorak(Frame f) {
        HitResult dubina = null, ravan = null, ista = null;
        if (povrsina instanceof Plane) for (Plane veca; (veca = ((Plane) povrsina).getSubsumedBy()) != null; ) povrsina = veca; // ARCore spaja ravni
        for (HitResult h : f.hitTest(sirina / 2f, visina / 2f)) {
            Trackable t = h.getTrackable();
            if (t.getTrackingState() != TrackingState.TRACKING) continue;
            if (t instanceof Plane) {
                // Ravan na kojoj se već mjeri važi i malo preko svoje nazubljene ivice
                if (ista == null && t.equals(povrsina) && ((Plane) t).isPoseInExtents(h.getHitPose())) ista = h;
                if (ravan == null && ((Plane) t).isPoseInPolygon(h.getHitPose())) ravan = h;
            } else if (dubina == null && dubinska(t)) dubina = h;
        }
        if (ista != null && (ravan == null || ravan.getDistance() > ista.getDistance() - tolerancija(ista))) ravan = ista;
        // Dubina je nemirnija od ravni, pa važi samo kad je jasno ispred nje: predmet koji stoji na podlozi
        HitResult h = ravan == null || dubina != null && dubina.getDistance() < ravan.getDistance() - tolerancija(ravan) ? dubina : ravan;
        if (h == null) { if (++bezPogotka > 6) { smirivac.ponovo(); povrsina = null; } return; }
        bezPogotka = 0;
        Object na = h == dubina ? DUBINA : h.getTrackable();
        if (povrsina != null && !na.equals(povrsina)) {
            novaPuta = na.equals(nova) ? novaPuta + 1 : 1;
            nova = na;
            if (novaPuta < 5) { // možda samo treptaj: dotle se drži stara površina, ako je još pod nišanom
                h = povrsina == DUBINA ? dubina : ista;
                if (h == null) return;
                na = povrsina;
            } else smirivac.ponovo();
        } else nova = null;
        povrsina = na;
        daljina = h.getDistance();
        smirivac.dodaj(f.getTimestamp() / 1e9, h.getHitPose().getTranslation());
    }
    private static float tolerancija(HitResult h) { return Math.max(.03f, .04f * h.getDistance()); }

    static void uvecaj(float[] pv, float z) { for (int i = 0; i < 16; i += 4) { pv[i] *= z; pv[i + 1] *= z; } }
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
        bezZive = true; // nedovršena linija ne ide na sliku; sačeka se da se nacrta kadar bez nje
        crtez.postDelayed(new Runnable() { @Override public void run() { if (!isFinishing()) snimi(); } }, 120);
    }
    private void snimi() {
        final Bitmap b = Bitmap.createBitmap(gl.getWidth(), gl.getHeight(), Bitmap.Config.ARGB_8888);
        final Scena s = crtez.scena;
        PixelCopy.request(gl, b, new PixelCopy.OnPixelCopyFinishedListener() { @Override public void onPixelCopyFinished(int ishod) {
            bezZive = false;
            boolean ok = ishod == PixelCopy.SUCCESS;
            if (ok) {
                crtez.crtaj(new Canvas(b), s, false);
                try (OutputStream o = new FileOutputStream(Slika.fajl(Uzivo.this, Slika.MJERE))) { ok = b.compress(Bitmap.CompressFormat.JPEG, 90, o); } catch (IOException e) { ok = false; }
            }
            if (ok) Slika.posalji(Uzivo.this); else Toast.makeText(Uzivo.this, "Slika nije spremljena. Probaj opet.", Toast.LENGTH_LONG).show();
        } }, new Handler(Looper.getMainLooper()));
    }

    /** Brojke i nišan preko slike kamere; linije crta GL nit. Nišan je siv bez podloge, bijel dok se ruka pomjera, žut kad je miran. */
    class Crtez extends View {
        Scena scena = new Scena();
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        Crtez(Context c) { super(c); }
        @Override protected void onDraw(Canvas c) { crtaj(c, scena, true); }

        void crtaj(Canvas c, Scena s, boolean nisan) {
            for (Duz d : s.duzi) if (d.vidi && !d.ziva) natpis(c, pise(d.metara), (d.ax + d.bx) / 2, (d.ay + d.by) / 2 - dp(24));
            for (Znak z : s.znakovi) natpis(c, z.tekst, z.x, z.y - dp(42));
            if (!nisan) return;
            float x = getWidth() / 2f, y = getHeight() / 2f;
            int boja = !s.pogodak ? 0xffb9bec0 : s.miran ? ZUTA : BIJELA;
            p.setStyle(Paint.Style.STROKE);
            for (int i = 0; i < 2; i++) { p.setColor(i == 0 ? CRNA : boja); p.setStrokeWidth(dp(i == 0 ? 6 : 3)); c.drawCircle(x, y, dp(20), p); }
            p.setStyle(Paint.Style.FILL);
            p.setColor(CRNA); c.drawCircle(x, y, dp(4), p);
            p.setColor(boja); c.drawCircle(x, y, dp(2.5f), p);
        }
        private void natpis(Canvas c, String t, float x, float y) {
            p.setTypeface(Typeface.DEFAULT_BOLD); p.setTextSize(dp(18)); p.setTextAlign(Paint.Align.CENTER);
            float w = p.measureText(t) / 2 + dp(9), h = dp(15);
            p.setColor(ZUTA); c.drawRoundRect(x - w, y - h, x + w, y + h, dp(4), dp(4), p);
            p.setColor(CRNA); c.drawText(t, x, y + dp(6.5f), p);
        }
    }
}
