# Gradilište

Android aplikacija za evidenciju sati radnika na gradilištu: baza radnika sa satnicama ili fiksnom platom, HTZ oprema po radniku (veličina odijela, broj cipela, datum zaduženja) s podsjetnikom da se poruči nova, spisak ljudi koji traže posao, spisak za svaki mjesec, dnevni upis prisustva i sati, iznos za banku koji se odbija od zarade, avans na rate, troškovi po danima sa slikom računa, pranje vozila po broju pranja i cijeni, blagajna (zaduženi keš minus troškovi), ukupan keš za preuzimanje u KM i EUR, dnevnik radova, gorivo po radniku i po vozilu i koliko ga kom radniku otprilike pripada po udaljenosti od gradilišta (upisuje se ovdje ili stiže s drugog telefona iz aplikacije [Gorivo](../gorivo)), registar vozila s registracijom, kvarovi mašina, ko je bio na kojoj mašini po danima, kišni dani, TO DO lista, mjesečna Excel tabela, svijetla i tamna tema. Svaki dan podsjeća na upis radnika i sati i priprema broj doručaka i večera za Viber (`Podsjetnik.java`), a šta još čeka, piše i na zvoncetu gore desno (`obavjestenja()` u `app.js`, po istim pravilima). Podaci su na telefonu, a dnevnu kopiju u izabrani fajl na Google Driveu pravi `AutoKopija.java` preko aplikacije Drive. Stranica nema pristup internetu; koristi ga samo `veza/Veza.java`, i to tek kad korisnik poveže telefone.

- `index.html`, `app.js` – ekran i logika
- `znakovi.js`, `marke/` – znakovi proizvođača uz nazive mašina i vozila, s riječima i modelima po kojima se prepoznaju
- `karta.js`, `karta/` – mjesta i putevi iz OpenStreetMap-a, za kilometre od mjesta do gradilišta bez interneta (licenca ODbL, vidi `karta/README.md`)
- `info.js` – kartica puta: trasa, procenat završenosti, materijali i zahtjevi za ponudu; `recepti.js` su okvirne recepture za beton, `predmjer.js` čita predmjer iz Excela na telefonu i razvrstava stavke u materijale
- `podaci.js` – podaci o ugovorenom poslu, nije u repozitoriju, dodaje ga `android/build.sh` ako je zadat `PODACI`
- `listovi.js` – listovi građevinskog dnevnika: redni broj, potpis, ispravke; i potpis na PDF-u i Excelu
- `knjiga.js` – građevinska knjiga: mjere i račun uz urađene količine, listovi po stavkama, ovjera i štampa
- `ikona.svg` – isti crtež kao ikonica aplikacije, za pozdravni ekran
- `xlsx.js` – pravljenje Excel fajla
- `pdf.js` – PDF za telefon: isplata, poručeni obroci, zahtjevi za ponudu
- `android/src/app/gradiliste/sati/` – omotač: `Main.java` prikazuje stranicu, `Podaci.java` čuva podatke, `Pozadina.java` svakih 15 minuta preuzima gorivo dok aplikacija nije otvorena
- `beton.js` – narudžbe betona, veza s aplikacijom [Бетонара](../betonara) i dnevni izvještaj za Viber
- `android/src/app/gradiliste/veza/Veza.java` – put do baze, isti za sve tri aplikacije
- `android/build.sh` – pravi potpisan APK (na vrhu piše šta treba). Nova verzija mora biti potpisana istim ključem i imati veći `versionCode`.

## Gorivo s drugog telefona

Korisnik na svom Google nalogu napravi besplatnu bazu (Firebase Realtime Database); koraci su u aplikaciji, kartica Gorivo, „Poveži telefone“. Aplikacija napravi tajnu i pošalje je pozivnicom na telefon čovjeka koji sipa. Iz tajne se računaju mjesto u bazi i ključ, pa je u bazi sve šifrovano, a pravila baze puštaju samo onoga ko zna cijelo mjesto. Adresa i tajna su samo na povezanim telefonima i u kopiji podataka, a ne u ovom repozitoriju.

- `mjesto/spisak`: imena radnika, vozila i ostalih koji sipaju (ostali idu uz vozila, da ih vidi i Гориво 1.0, a `ostali` kaže koji su to), objavljuje ih Gradilište kad se promijene; kad se veza prekine, umjesto njih poruka o tome i vrijeme zadnjeg upisanog slanja sa svakog telefona, pa onaj telefon zna šta još nije stiglo
- `mjesto/gorivo/telefon` i `mjesto/v/telefon`: svi upisi s tog telefona od prvog dana prošlog mjeseca (i raniji, ako su poslani tek u zadnjih mjesec dana) i vrijeme zadnjeg slanja

Gradilište upisuje novo samo, a pita jedino ono što ne može znati (`razvrstaj()` u `app.js`). Bez baze isto radi i preko fajla s Vibera.

## Izdanje za Google Play

`android/play.sh` od istog koda pravi `build/play/gradiliste.aab` za Play Console i `gradiliste-play.apk` za probu. To izdanje ima svoj ID (`app.gradiliste.evidencija`), cilja Android 16, nema znakova proizvođača, imenika, interneta ni ugrađene šifre (`JAVNA` u `app.js`). Za svaku novu verziju na Play Storeu povećaj `KOD` i `VERZIJA`. Politika privatnosti i tekst za prodavnicu su u `play/`.

## Fakture i kilometraža (8.0)

- `fakture.js` čita firmu, broj, datum, rok i iznos sa slike, na telefonu i bez interneta. Tesseract (Apache 2.0) i jezici `bos` i `srp` preuzimaju se s npm-a pri pravljenju APK-a.
- Kolektivni odmor: `S.odmor` ({od, do}); dok traje stižu samo obavještenja o registraciji (`naOdmoru()` u `app.js`, `Podsjetnik.odmor` u Javi moraju se slagati).
- Velike padavine na Tjentištu: `Vrijeme.java` svaka 3 sata preuzme prognozu sa Yr-a (api.met.no, CC BY 4.0); pragovi su u `Vrijeme.nivo` i `jako()` u `app.js`.
- Brojač poziva od 7 do 17 h (`Pozivi.java`) čita samo vrstu poziva, bez brojeva i imena.
- Fakture: slika ili PDF (i podijeljen iz PDF čitača ili Vibera); strane PDF-a postaju slike (`Main.faktura`). Imena onih koji plaćaju daje `PLATIOCI` pri pravljenju APK-a. Pravilo „svaka 3 dana“ je u `cekaFaktura()` (`app.js`) i `Podsjetnik.fakture()`.
- Kilometraža: `Voznja.java` (servis), `Kilometri.java` (račun, bez Androida) i `Auto.java` (Bluetooth veza s autom). Pamti se samo zbir po danima i zadnja tačka. Dan u kojem lokacija duže nije radila računa se iz putanje.

## Dnevnik, mašine, količine i materijal (9.0)

- `dnevnik.js` – slike, vrijeme i ljudi po danu, PDF dnevnika za mjesec, urađene količine, prijem materijala i trošak po vrsti posla
- `cisterna.js` – gorivo u cisterni: mjerenje svaka 3 dana, procjena za naredna 3, javljanje kad padne i poručivanje
- `banka.js` – spisak za banku sa slike: čitanje imena i iznosa na telefonu, provjera po zbiru i upis samo za radnike sa spiska
- `lenjir.js` – lenjir u milimetrima i kompas na početnom ekranu
- `koverte.js` – pakovanje plata u koverte preko cijelog ekrana, radnik po radnik
- `korak.js` – dugme „Sljedeće“ na vrhu ekrana: pogađa naredni korak, dovede do njega i poslije završenog sam pomjera ekran; isključuje se u podešavanjima
- `masine.js` – stanja radnih sati i kilometara, podsjetnik za servis, potrošnja goriva po satu ili na 100 km, poruka čovjeku koji radi na mašini da javi stanje, serijski broj, dvije slike stanja i spisak dijelova. Šeme dijelova za CAT nisu u aplikaciji jer su zaštićene; dugme otvara zvanični Cat servis
- Radne sate i kilometre upisuje samo Gradilište; Гориво šalje mašinu i litre (1.3 je kratko slala i stanje, 1.4 više ne)

## Zaključen obračun i dnevnik za štampu (9.1)

- `obracun.js` – kad se plate označe kao isplaćene, obračun mjeseca se zapamti i više se ne mijenja; kasnije izmjene se vide samo kao razlika. Preplata na banci mora se riješiti (smanjiti banku, prenijeti kao dug ili ne tražiti nazad) prije zaključavanja i isplate. Sati se zbog neradnog dana brišu tek poslije potvrde
- Dnevnik za štampu (`a4` u `pdf.js`): A4, svaki dan poseban list s licem i naličjem, mjesto za primjedbe i ovjeru. Nije zvanični obrazac

## Zaštita (9.2)

- `Brava.java` – kopija se može zaključati lozinkom (PBKDF2 i AES-GCM, format je opisan u fajlu). Važi i za automatsku kopiju; stare kopije se i dalje čitaju. Podaci na telefonu nisu dodatno zaključani, njih već štiti sam telefon
- Poslije 5 pogrešnih šifri čeka se minut, pa 5, 15 i 60 minuta; otisak prsta radi i tada
- U spisku otvorenih aplikacija sadržaj se ne vidi

## Potpisani listovi (9.3)

Ime aplikacije na telefonu je „Стройка“. List dnevnika dobija redni broj kad se prvi put štampa i zadržava ga; dan koji je upisan naknadno dobija sljedeći slobodan broj. Kad nadzor potpiše, dan se zaključava sa sadržajem kakav je bio na papiru. Ispravka traži otisak i razlog, raniji sadržaj ostaje sačuvan, a novi list se ponovo potpisuje. Ako dan nije potpisan duže od 3 dana, stiže obavještenje (isto pravilo je u `kasneListovi` i `Podsjetnik.listovi`).

Potpis vlasnika se ugrađuje pri pravljenju APK-a (`POTPIS`) i nije u repozitoriju; može se zamijeniti i iz aplikacije, slikom s papira. Serijski broj mašine čita se sa slike pločice istim čitačem kao fakture, na telefonu i bez interneta.

## Građevinska knjiga (9.4)

Svaka stavka predmjera u kojoj je nešto urađeno ima svoj list. Upisi su isti oni iz dnevnika (`S.kolicine`), a u knjizi se dopune mjestom, stacionažom i mjerama. Račun zavisi od jedinice mjere (m³, m², m, km, kg, t, komad); kad mjere postoje, količina je uvijek rezultat računa. U dan koji je potpisan mogu se dopisati samo mjere koje daju potpisanu količinu.

Redni broj lista je stalan od prve štampe ili ovjere. Ovjerena količina vodi se odvojeno od izvedene, po mjesecu, i ne može biti veća od izvedene. Ako predmjer i projekat nemaju istu količinu, na listu stoje obje, a ostatak se računa prema projektu. Cijena u knjizi nema.

U dnevniku se po riječima iz teksta prepozna vrsta radova (`VRSTE_RADA` u `knjiga.js`) i ponude stavke iz predmjera: prvo one na kojima se nedavno radilo, pa one s najviše istih riječi. Označena stavka odmah dobija list u knjizi, a dok nema količinu stoji pod „Rađeno, a nema količine“. Količina i stacionaža iz teksta se samo ponude, ne upisuju se same.

Crteži u knjizi (`crtezi.js`) prave se sami. Po projektu: presjek i izgled potpornog zida po kampadama i slojevi kolovoza, iz `PODACI.presjeci` i `PODACI.kolovoz` (nisu u repozitoriju). Zid i kampade se prepoznaju iz mjesta („PZ 5, kampade 3-4“) ili iz stacionaže, a ako nije jasno koji je zid, crtež po projektu se ne stavlja. Izvedeno stanje: kotirana skica iz upisanih mjera. Za beton zida stoji i količina po projektu za iste kampade i razlika.
