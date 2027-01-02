# Metar

Mala Android aplikacija koja mjeri dužinu predmeta sa slike. Uz predmet se stavi bankovna kartica, list A4 ili nešto drugo poznate veličine, na istu podlogu. Dodir na karticu nalazi njene uglove, a dva dodira označe krajeve predmeta.

- `racun.js` – račun bez ekrana: iz četiri ugla dobija se ravan podloge (homografija), pa ukošena slika ne kvari mjeru; procjena greške i traženje kartice
- `app.js`, `index.html` – ekran, dodiri, crtanje i primjer
- `fonts.css` – font s interneta za otvaranje u pregledniku; u APK ide font iz paketa
- `android/` – omotač, kamera i slanje slike; aplikacija nema nijednu dozvolu, pa ni internet
- `android/build.sh` – pravi potpisan APK (na vrhu piše šta treba). Nova verzija mora biti potpisana istim ključem i imati veći `versionCode`.

Mjeri se samo ono što leži u istoj ravni s karticom.
