package app.gradiliste.sati;

import java.io.*;
import java.util.zip.*;

/** Rezervna kopija: ZIP sa podaci.json i folderom racuni. */
final class Kopija {
    static final String DATA = "podaci.json", DIR = "racuni";
    private Kopija() {}

    static void copy(InputStream in, OutputStream out) throws IOException {
        if (in == null) throw new IOException("nema fajla");
        byte[] b = new byte[16384];
        for (int n; (n = in.read(b)) > 0; ) out.write(b, 0, n);
    }

    /** Tekst iz fajla druge aplikacije, najviše zadani broj bajtova. */
    static String tekst(InputStream in, int najvise) throws IOException {
        if (in == null) throw new IOException("nema fajla");
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        byte[] b = new byte[16384];
        for (int n; (n = in.read(b)) > 0; ) { o.write(b, 0, n); if (o.size() > najvise) throw new IOException("prevelik fajl"); }
        return o.toString("UTF-8");
    }

    static void zip(String podaci, File files, File out) throws IOException {
        try (ZipOutputStream z = new ZipOutputStream(new BufferedOutputStream(new FileOutputStream(out)))) {
            add(z, DATA, new ByteArrayInputStream(podaci.getBytes("UTF-8")));
            File[] all = new File(files, DIR).listFiles();
            if (all != null) for (File f : all) if (f.getName().matches("\\w+\\.jpg")) add(z, DIR + "/" + f.getName(), new FileInputStream(f));
        }
    }

    private static void add(ZipOutputStream z, String name, InputStream sta) throws IOException {
        try (InputStream in = sta) { z.putNextEntry(new ZipEntry(name)); copy(in, z); }
        z.closeEntry();
    }

    /** Vraća tekst podataka i vadi slike. Čita i stare kopije, koje su običan JSON. */
    static String read(InputStream raw, File files) throws IOException {
        if (raw == null) throw new IOException("nema fajla");
        BufferedInputStream in = new BufferedInputStream(raw);
        in.mark(4); int a = in.read(), b = in.read(); in.reset();
        if (a != 'P' || b != 'K') return tekst(in, 32 << 20);
        ByteArrayOutputStream text = new ByteArrayOutputStream();
        ZipInputStream z = new ZipInputStream(in);
        for (ZipEntry e; (e = z.getNextEntry()) != null; ) {
            if (e.getName().equals(DATA)) copy(z, text);
            else if (e.getName().matches(DIR + "/\\w+\\.jpg")) {
                File f = new File(files, e.getName());
                f.getParentFile().mkdirs();
                try (OutputStream o = new FileOutputStream(f)) { copy(z, o); }
            }
        }
        return text.toString("UTF-8");
    }
}
