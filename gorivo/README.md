# Gorivo

Mala Android aplikacija za čovjeka koji sipa gorivo na gradilištu. Na svom telefonu upisuje kome je koliko nasuo, a upisi sami stižu u karticu Gorivo u aplikaciji [Gradilište](../gradiliste), preko besplatne baze na Google nalogu onoga ko vodi gradilište (opisano u `gradiliste/README.md`).

1. U Gradilištu, kartica Gorivo, „Poveži telefone“, pa „Pošalji pozivnicu na Viber“.
2. Čovjek koji sipa kopira tu poruku i u ovoj aplikaciji dodirne „Zalijepi pozivnicu“. Spisak imena stiže sam.
3. Bira ime (iz najčešćih, po grupi ili traženjem) i upisuje litre, ili dodirne količinu koju je ta osoba zadnji put sipala. Upis odlazi odmah, a ako nema interneta, čim ga opet bude, i kad je aplikacija zatvorena.

Bez baze isto ide preko Vibera: iz Gradilišta stigne `Spisak-za-gorivo.json` (samo imena, bez satnica i brojeva telefona), a „Pošalji na Viber“ šalje `Gorivo-dan-mjesec-godina.json`, koji se dodirne i otvori u Gradilištu.

U svakom slanju su svi upisi od prvog dana prošlog mjeseca (i raniji, ako su poslani tek u zadnjih mjesec dana), i oni koji su izmijenjeni ili obrisani, pa se ništa ne izgubi ni kad neko slanje ne stigne ili stigne dva puta. Upis se prepoznaje po `id`, a novije slanje po polju `vrijeme`, koje uvijek raste.

- `index.html`, `app.js` – ekran i logika; opis podataka je na vrhu `app.js`
- `android/` – omotač (`Main.java`), slanje u bazu i čekanje na internet (`Slanje.java`), fajl za Viber (`Fajl.java`), podsjetnik u 17:30 dok nešto nije poslano (`Podsjetnik.java`)
- `../gradiliste/android/src/app/gradiliste/veza/Veza.java` – put do baze, isti za obje aplikacije
- `android/build.sh` – pravi potpisan APK (na vrhu piše šta treba). Nova verzija mora biti potpisana istim ključem i imati veći `versionCode`.
