# Gradilište

Android aplikacija za evidenciju sati radnika na gradilištu: baza radnika sa satnicama ili fiksnom platom, spisak ljudi koji traže posao, spisak za svaki mjesec, dnevni upis prisustva i sati, iznos za banku koji se odbija od zarade, avans na rate, troškovi po danima sa slikom računa, pranje vozila po broju pranja i cijeni, blagajna (zaduženi keš minus troškovi), ukupan keš za preuzimanje u KM i EUR, dnevnik radova, gorivo po radniku i po vozilu i koliko ga kom radniku otprilike pripada po udaljenosti od gradilišta, registar vozila s registracijom, kvarovi mašina, ko je bio na kojoj mašini po danima, kišni dani, TO DO lista, mjesečna Excel tabela, svijetla i tamna tema. Svaki dan podsjeća na upis radnika i sati i priprema broj doručaka i večera za Viber (`Podsjetnik.java`), a šta još čeka, piše i na zvoncetu gore desno (`obavjestenja()` u `app.js`, po istim pravilima). Aplikacija nema pristup internetu; podaci su na telefonu, a dnevnu kopiju u izabrani fajl na Google Driveu pravi `AutoKopija.java` preko aplikacije Drive.

- `index.html`, `app.js` – ekran i logika
- `znakovi.js`, `marke/` – znakovi proizvođača uz nazive mašina i vozila, s riječima i modelima po kojima se prepoznaju
- `karta.js`, `karta/` – mjesta i putevi iz OpenStreetMap-a, za kilometre od mjesta do gradilišta bez interneta (licenca ODbL, vidi `karta/README.md`)
- `xlsx.js` – pravljenje Excel fajla
- `pdf.js` – PDF za telefon: isplata i poručeni obroci
- `android/build.sh` – pravi potpisan APK (na vrhu piše šta treba). Nova verzija mora biti potpisana istim ključem i imati veći `versionCode`.
