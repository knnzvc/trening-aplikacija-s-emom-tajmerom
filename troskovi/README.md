# Трошкови

Android aplikacija za praćenje mjesečnih troškova. `index.html`, `app.js`, `faktura.js` (čitanje računa za telefon iz PDF-a) i `ikone.js` su stranica, a `android/` je omotač (otisak prsta, jutarnje obavještenje, kopija na Google Drive). Oblik podataka je opisan na početku `app.js`.

APK: `ANDROID_JAR=… KEYSTORE=… KEYPASS=… android/build.sh`. Ključ za potpis se ne čuva u repozitoriju; bez istog ključa nova verzija se ne može instalirati preko stare.
