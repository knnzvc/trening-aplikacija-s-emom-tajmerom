#!/bin/bash
# Pravi potpisan APK. Treba: aapt, zipalign, apksigner, dalvik-exchange (Ubuntu paketi), JDK, npm.
# ANDROID_JAR = android.jar (API 34), KEYSTORE = ključ za potpis (ne ide u repozitorij), KEYPASS = lozinka
# SIFRA = šifra za brisanje svih troškova, samo cifre (ne ide u repozitorij)
# PODACI = podaci.js s trasom, predmjerom i armaturom za karticu puta; može i bez njega (ugovoreni posao, ne ide u repozitorij)
# OSTALI = početni spisak ostalih koji sipaju gorivo, imena odvojena sa |; može i bez njega (imena ne idu u repozitorij)
# RUTA = početna putanja za kilometražu, npr. {"dom":50,"krug":5,"ture":2,"jednom":[{"ime":"Skladište","km":20}]}; može i bez nje
# NABAVKA = direktor|ko dovozi gorivo, imena iz imenika; može i bez njih
# PLATIOCI = imena iz imenika kojima se fakture šalju na plaćanje, odvojena sa |; može i bez njih
# REGISTRATOR = ime iz imenika kome se šalje poruka kad ističe registracija; može i bez njega
# POTPIS = putanja do PNG-a s potpisom za PDF, Excel i pozdrav; može i bez njega
# FIRMA = adresa firme za brzu poštu; može i bez nje
# AUTOR = red ispod potpisa na dnu ekrana, npr. ime i telefon; može i bez njega (ne ide u repozitorij)
set -euo pipefail
cd "$(dirname "$0")"; : "${ANDROID_JAR:?}" "${KEYSTORE:?}" "${KEYPASS:?}" "${SIFRA:?}"
B=build; rm -rf "$B"; mkdir -p "$B"/{cls,assets/fonts,npm}
cp ../ikona.svg ../index.html ../app.js ../xlsx.js ../pdf.js ../znakovi.js ../fakture.js ../karta.js ../predmjer.js ../recepti.js ../info.js ../masine.js ../dnevnik.js ../listovi.js ../crtezi.js ../knjiga.js ../beton.js ../korak.js ../cisterna.js ../banka.js ../koverte.js ../lenjir.js ../obracun.js "$B/assets/"; cp -r ../marke ../karta "$B/assets/"; rm "$B/assets/karta/README.md"
[[ $SIFRA =~ ^[0-9]+$ ]]; echo "self.SIFRA='$SIFRA';" > "$B/assets/sifra.js"
if [ -n "${PODACI:-}" ]; then cp "$PODACI" "$B/assets/podaci.js"; else echo "self.PODACI=null;" > "$B/assets/podaci.js"; fi
printf '%s' "${OSTALI:-}" | python3 -c 'import json,sys; l=[x.strip() for x in sys.stdin.read().split("|") if x.strip()]; print("self.OSTALI=" + json.dumps(l or None) + ";")' >> "$B/assets/sifra.js"
printf '%s' "${REGISTRATOR:-}" | python3 -c 'import json,sys; print("self.REGISTRATOR=" + json.dumps(sys.stdin.read().strip()) + ";")' >> "$B/assets/sifra.js"
printf '%s' "${FIRMA:-}" | python3 -c 'import json,sys; print("self.FIRMA=" + json.dumps(sys.stdin.read().strip()) + ";")' >> "$B/assets/sifra.js"
printf '%s' "${RUTA:-null}" | python3 -c 'import json,sys; print("self.RUTA=" + json.dumps(json.load(sys.stdin)) + ";")' >> "$B/assets/sifra.js"
printf '%s' "${PLATIOCI:-}" | python3 -c 'import json,sys; print("self.PLATIOCI=" + json.dumps([x.strip() for x in sys.stdin.read().split("|") if x.strip()]) + ";")' >> "$B/assets/sifra.js"
printf '%s' "${NABAVKA:-}" | python3 -c 'import json,sys; print("self.NABAVKA=" + json.dumps([x.strip() for x in sys.stdin.read().split("|") if x.strip()]) + ";")' >> "$B/assets/sifra.js"
# IZOHIPSE = slika terena iz projekta za pozadinu početnog ekrana; bez nje je pozadina jednobojna (podaci iz projekta ne idu u repozitorij)
if [ -n "${IZOHIPSE:-}" ]; then cp "$IZOHIPSE" "$B/assets/izohipse.svg" # i bijelo-siva za svijetlu temu
  sed 's/#8ccce8/#5b6b78/;s/stroke="#5fb4dc"/stroke="#8d9dab"/;s/stroke="#ffc62f"/stroke="#6f7f8c"/;s/fill="#a7d6ec"/fill="#4a5967"/;s/stroke="#171e25"/stroke="#f4f6f9"/' "$IZOHIPSE" > "$B/assets/izohipse-s.svg"; fi
[ -z "${POTPIS:-}" ] || echo "self.POTPIS='data:image/png;base64,$(base64 -w0 "$POTPIS")';" >> "$B/assets/sifra.js"
printf '%s' "${AUTOR:-}" | python3 -c 'import json,sys; print("self.AUTOR=" + json.dumps(sys.stdin.read()) + ";")' >> "$B/assets/sifra.js"
font(){ # paket, naziv, debljine, verzija, pisma
  mkdir "$B/npm/$1"; (cd "$B/npm/$1" && npm pack --silent "@fontsource/$1@$4" >/dev/null && tar xzf ./*.tgz)
  for w in $3; do for s in ${5:-latin-ext latin}; do
    cp "$B/npm/$1/package/files/$1-$s-$w-normal.woff2" "$B/assets/fonts/"
    case $s in latin) r='U+0000-00FF,U+2000-206F,U+20AC,U+2122,U+2212';; cyrillic) r='U+0400-045F,U+0490-0491,U+2116';; *) r='U+0100-02BA,U+1E00-1E9F';; esac
    echo "@font-face{font-family:'$2';font-weight:$w;src:url(fonts/$1-$s-$w-normal.woff2) format('woff2');unicode-range:$r}"
  done; done >> "$B/assets/fonts.css"
}
font arimo Arimo "400 700" 6.0.1
font roboto Roboto "400 700" 5.2.5
font great-vibes "Great Vibes" 400 5.2.5
font montserrat Montserrat "600 800" 6.0.1 "latin-ext latin cyrillic"
paket(){ mkdir -p "$B/npm/$1"; (cd "$B/npm/$1" && npm pack --silent "$2" >/dev/null && tar xzf ./*.tgz); }
mkdir "$B/assets/ocr" # čitanje faktura (fakture.js)
paket tess tesseract.js@5.1.1; paket core tesseract.js-core@5.1.1; paket bos @tesseract.js-data/bos@1.0.0; paket srp @tesseract.js-data/srp@1.0.0
cp "$B"/npm/tess/package/dist/{tesseract,worker}.min.js "$B"/npm/core/package/tesseract-core{,-simd}-lstm.wasm.js "$B/assets/ocr/"
for j in bos srp; do gunzip -c "$B/npm/$j/package/4.0.0_best_int/$j.traineddata.gz" > "$B/assets/ocr/$j.traineddata"; done
mkdir "$B/gen"; aapt package -f -M AndroidManifest.xml -S res -I "$ANDROID_JAR" -J "$B/gen"
javac -nowarn --release 8 -cp "$ANDROID_JAR" -d "$B/cls" $(find "$B/gen" -name R.java) src/app/gradiliste/{sati,veza}/*.java
dalvik-exchange --dex --min-sdk-version=26 --output="$B/classes.dex" "$B/cls"
aapt package -f -M AndroidManifest.xml -S res -A "$B/assets" -I "$ANDROID_JAR" -F "$B/u.apk"
(cd "$B" && aapt add u.apk classes.dex >/dev/null)
zipalign -f 4 "$B/u.apk" "$B/a.apk"
apksigner sign --ks "$KEYSTORE" --ks-pass env:KEYPASS --out "$B/gradiliste.apk" "$B/a.apk"
