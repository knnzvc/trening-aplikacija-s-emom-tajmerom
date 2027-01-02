# Pozadine

Android aplikacija koja se telefonu predstavlja kao živa pozadina (live wallpaper), a u stvari mijenja slike iz izabranih foldera u galeriji. Nema dozvolu za internet i slike samo čita.

- **Kada mijenja:** na svako (ili svako n-to) otključavanje, poslije određenog vremena ili jednom dnevno, kad se ekran ugasi, na povratak na početni ekran, na dvostruki dodir, i dugmetom među brzim prekidačima.
- **Posebna pravila:** drugi folderi po dobu dana, danima, mjesecima, punjaču ili slaboj bateriji i temi telefona. Važi prvo pravilo sa spiska koje odgovara, inače osnovni folderi.
- **Slike:** nasumično bez ponavljanja ili redom, kadar, zatamnjenje, zamućenje, pomjeranje i pretapanje; „Zadrži ovu“ i „Ne prikazuj više“.

Dok se pozadina ne vidi, aplikacija ništa ne radi: proteklo vrijeme se provjerava kad se pozadina opet pojavi, pa nema alarma.

- `index.html`, `app.js` – ekran s podešavanjima
- `android/src/…/Mjenjac.java` – kad se slika mijenja i koja je sljedeća; opis podešavanja je na vrhu
- `android/src/…/Uslovi.java` – da li posebno pravilo važi
- `android/src/…/Pozadina.java` – sama živa pozadina; `Kadar.java` priprema sliku, `Galerija.java` čita foldere, `Plocica.java` je brzi prekidač, `Main.java` omotač ekrana
- `android/build.sh` – pravi potpisan APK (na vrhu piše šta treba). Nova verzija mora biti potpisana istim ključem i imati veći `versionCode`.
