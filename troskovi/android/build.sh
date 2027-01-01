#!/bin/bash
# Pravi potpisan APK. Treba: aapt, zipalign, apksigner, dalvik-exchange (Ubuntu paketi), JDK, npm.
# ANDROID_JAR = android.jar (API 34), KEYSTORE = ključ za potpis (ne ide u repozitorij), KEYPASS = lozinka
set -euo pipefail
cd "$(dirname "$0")"; : "${ANDROID_JAR:?}" "${KEYSTORE:?}" "${KEYPASS:?}"
B=build; rm -rf "$B"; mkdir -p "$B"/{cls,gen,assets/fonts,npm}
cp ../index.html ../app.js ../ikone.js ../xlsx.js ../faktura.js "$B/assets/"
mkdir -p "$B/npm/pdf" "$B/assets/pdf"; (cd "$B/npm/pdf" && npm pack --silent pdfjs-dist@4.10.38 >/dev/null && tar xzf ./*.tgz) # čitač PDF-a, Apache-2.0
cp "$B"/npm/pdf/package/legacy/build/pdf{,.worker}.min.mjs "$B"/npm/pdf/package/LICENSE "$B/assets/pdf/"
font(){ # paket, verzija, naziv, debljina, dio imena fajla, pisma
  mkdir -p "$B/npm/$3"; (cd "$B/npm/$3" && npm pack --silent "$1@$2" >/dev/null && tar xzf ./*.tgz)
  for s in $6; do local f; f=$(basename "$B/npm/$3/package/files/"*"-$s-$5-normal.woff2"); cp "$B/npm/$3/package/files/$f" "$B/assets/fonts/"
    case $s in latin) r='U+0000-00FF,U+2000-206F,U+20AC,U+2212';; cyrillic) r='U+0400-045F';; *) r='U+0100-02BA';; esac
    echo "@font-face{font-family:'$3';font-weight:$4;src:url(fonts/$f) format('woff2');unicode-range:$r}"
  done >> "$B/assets/fonts.css"; }
font @fontsource-variable/inter 5.1.0 Inter "100 900" wght "latin latin-ext cyrillic"
font @fontsource/great-vibes 5.2.5 "Great Vibes" 400 400 "latin latin-ext"
aapt package -f -M AndroidManifest.xml -S res -I "$ANDROID_JAR" -J "$B/gen"
javac -encoding UTF-8 -nowarn --release 8 -cp "$ANDROID_JAR" -d "$B/cls" $(find "$B/gen" src -name '*.java')
dalvik-exchange --dex --min-sdk-version=26 --output="$B/classes.dex" "$B/cls"
aapt package -f -M AndroidManifest.xml -S res -A "$B/assets" -I "$ANDROID_JAR" -F "$B/u.apk"
(cd "$B" && aapt add u.apk classes.dex >/dev/null)
zipalign -f 4 "$B/u.apk" "$B/a.apk"
apksigner sign --ks "$KEYSTORE" --ks-pass env:KEYPASS --out "$B/troskovi.apk" "$B/a.apk"
