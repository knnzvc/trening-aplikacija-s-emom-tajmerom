package app.gradiliste.sati;

import android.app.Activity;
import android.hardware.*;
import java.util.Locale;

/** Kuda gleda vrh telefona, iz magnetnog senzora; bez lokacije. Stranici se javlja samo kad se smjer promijeni. */
abstract class Kompas implements SensorEventListener {
    private static final float ODSTUPANJE = new GeomagneticField(43.347f, 18.69f, 600, System.currentTimeMillis()).getDeclination(); // magnetni i pravi sjever na gradilištu
    private final Activity a;
    private final SensorManager sm;
    private final Sensor s;
    private float zadnji = 999;
    private long kad;
    Kompas(Activity a) { this.a = a; sm = a.getSystemService(SensorManager.class); s = sm == null ? null : sm.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR); }
    abstract void smjer(String stepeni);
    boolean ima() { return s != null; }
    void kreni() { if (s != null) { sm.unregisterListener(this); zadnji = 999; sm.registerListener(this, s, SensorManager.SENSOR_DELAY_UI); } }
    void stani() { if (s != null) sm.unregisterListener(this); }
    @Override public void onAccuracyChanged(Sensor x, int t) { }
    @Override public void onSensorChanged(SensorEvent e) {
        float[] r = new float[9], q = new float[9], o = new float[3];
        SensorManager.getRotationMatrixFromVector(r, e.values);
        boolean uspravan = Math.abs(r[8]) < .5f; // telefon se drži uspravno, pa se gleda kuda su okrenuta leđa
        int u = a.getWindowManager().getDefaultDisplay().getRotation();
        int x = u == 1 ? SensorManager.AXIS_Y : u == 2 ? SensorManager.AXIS_MINUS_X : u == 3 ? SensorManager.AXIS_MINUS_Y : SensorManager.AXIS_X;
        int y = uspravan ? SensorManager.AXIS_Z : u == 1 ? SensorManager.AXIS_MINUS_X : u == 2 ? SensorManager.AXIS_MINUS_Y : u == 3 ? SensorManager.AXIS_X : SensorManager.AXIS_Y;
        if (!SensorManager.remapCoordinateSystem(r, x, y, q)) return;
        SensorManager.getOrientation(q, o);
        float d = (float) Math.toDegrees(o[0]) + ODSTUPANJE, razlika = Math.abs(d - zadnji) % 360;
        if (Math.min(razlika, 360 - razlika) < 1 || e.timestamp - kad < 100000000L && zadnji != 999) return;
        zadnji = d; kad = e.timestamp; smjer(String.format(Locale.US, "%.1f", d));
    }
}
