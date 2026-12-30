package app.trening.emom;

/** Na koje brojeve se smije poslati SMS: domaći mobilni uvijek, strani samo ako su u imeniku, fiksni i kratki nikad. */
final class Broj {
    private Broj() {}

    private static String cist(String b) {
        String n = b == null ? "" : b.replaceAll("[^0-9+]", "");
        return n.startsWith("00") ? "+" + n.substring(2) : n;
    }

    static boolean zaSms(String broj, boolean uImeniku) {
        String n = cist(broj);
        if (n.replace("+", "").length() < 8) return false;
        if (n.startsWith("+387")) return n.startsWith("6", 4);
        if (n.startsWith("0")) return n.startsWith("6", 1);
        return uImeniku;
    }

    /** Isti broj sa i bez pozivnog za državu daje isti ključ. */
    static String kljuc(String broj) { String n = cist(broj); return n.length() > 8 ? n.substring(n.length() - 8) : n; }
}
