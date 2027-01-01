# Бетонара

Mala Android aplikacija za rukovaoca na betonari. Narudžbe betona stižu iz aplikacije [Gradilište](../gradiliste) (kartica puta, „Naruči beton“), a njegovi odgovori se tamo vraćaju sami, preko iste besplatne baze kao gorivo.

1. U Gradilištu: „Naruči beton“, „Poveži betonaru“, pa „Pošalji pozivnicu na Viber“.
2. Rukovalac kopira tu poruku i ovdje dodirne „Zalijepi pozivnicu“.
3. Svaka narudžba ima klasu, količinu, dan i sat, mjesto ugradnje, napomenu i okvirnu recepturu. Kad je otvori, na gradilištu piše „pregledano“; poslije javlja da prihvata ili ne može i upisuje svaki mikser koji krene. Mikseri se u Gradilištu sami upisuju u prijem materijala.

Izmijenjena narudžba ima veći `izm`, pa se mora ponovo pogledati. U svakom slanju je sve za narudžbe sa spiska, a novije slanje se prepoznaje po polju `vrijeme`, koje uvijek raste. Veza ima svoju tajnu, pa rukovalac ne vidi gorivo, a onaj ko sipa gorivo ne vidi narudžbe.

- `index.html`, `app.js` – ekran i logika; opis podataka je na vrhu `app.js`
- `android/` – omotač (`Main.java`), slanje i čekanje na internet (`Slanje.java`), provjera novih narudžbi svakih 15 minuta i obavještenja (`Stiglo.java`)
- `../gradiliste/android/src/app/gradiliste/veza/Veza.java` – put do baze
- `android/build.sh` – pravi potpisan APK (na vrhu piše šta treba). Nova verzija mora biti potpisana istim ključem i imati veći `versionCode`.
