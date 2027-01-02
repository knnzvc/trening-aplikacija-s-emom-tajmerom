# Metar

Mala Android aplikacija koja mjeri dužinu predmeta kamerom, na dva načina.

**Uživo, bez kartice:** nišan se dovede na jedan pa na drugi kraj predmeta. Prostor u metrima računa Googleov ARCore, pa treba telefon koji ga podržava i „Google Play usluge za AR“. Greška je obično centimetar-dva.

**Daljinomjer:** dodir na sliku daje udaljenost od telefona do tog mjesta. Do 8 m iz jednog dodira, a dalje iz dva dodira s dva stajališta (`Daljina.java`).

**Sa slike, tačnije za sitne predmete:** uz predmet se stavi bankovna kartica, list A4 ili nešto drugo poznate veličine, na istu podlogu. Dodir na karticu nalazi njene uglove, a dva dodira označe krajeve predmeta.

- `racun.js` – račun bez ekrana: iz četiri ugla dobija se ravan podloge (homografija), pa ukošena slika ne kvari mjeru; procjena greške i traženje kartice
- `app.js`, `index.html` – ekran, dodiri, crtanje i primjer
- `fonts.css` – font s interneta za otvaranje u pregledniku; u APK ide font iz paketa
- `android/` – omotač, kamera i slanje slike (`Main.java`, `Slika.java`) i mjerenje uživo (`Uzivo.java`, smirivanje nišana u `Smirivac.java`); jedina dozvola je kamera
- `android/build.sh` – pravi potpisan APK (na vrhu piše šta treba). Nova verzija mora biti potpisana istim ključem i imati veći `versionCode`.

Sa slike se mjeri samo ono što leži u istoj ravni s karticom.
