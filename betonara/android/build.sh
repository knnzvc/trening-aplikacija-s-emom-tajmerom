#!/bin/bash
# Pravi potpisan APK aplikacije Betonara. Treba isto što i gradiliste/android/build.sh:
# ANDROID_JAR = android.jar (API 34), KEYSTORE = ključ za potpis (ne ide u repozitorij), KEYPASS = lozinka,
# AUTOR = sitan red na dnu ekrana, npr. ime i telefon; može i bez njega (ne ide u repozitorij)
set -euo pipefail
cd "$(dirname "$0")"; : "${ANDROID_JAR:?}" "${KEYSTORE:?}" "${KEYPASS:?}"
B=build; rm -rf "$B"; mkdir -p "$B"/{cls,assets/fonts,npm,gen}
cp ../index.html ../app.js "$B/assets/"
printf '%s' "${AUTOR:-}" | python3 -c 'import json,sys; print("self.AUTOR=" + json.dumps(sys.stdin.read()) + ";")' > "$B/assets/autor.js"
(cd "$B/npm" && npm pack --silent @fontsource/roboto@5.2.5 >/dev/null && tar xzf ./*.tgz)
for w in 400 700; do for s in latin-ext latin; do
  cp "$B/npm/package/files/roboto-$s-$w-normal.woff2" "$B/assets/fonts/"
  r=$([ $s = latin ] && echo 'U+0000-00FF,U+2000-206F,U+20AC,U+2122,U+2212' || echo 'U+0100-02BA,U+1E00-1E9F')
  echo "@font-face{font-family:'Roboto';font-weight:$w;src:url(fonts/roboto-$s-$w-normal.woff2) format('woff2');unicode-range:$r}"
done; done > "$B/assets/fonts.css"
aapt package -f -M AndroidManifest.xml -S res -I "$ANDROID_JAR" -J "$B/gen"
javac -encoding UTF-8 -nowarn --release 8 -cp "$ANDROID_JAR" -d "$B/cls" $(find "$B/gen" -name R.java) src/app/gradiliste/betonara/*.java ../../gradiliste/android/src/app/gradiliste/veza/*.java
dalvik-exchange --dex --min-sdk-version=26 --output="$B/classes.dex" "$B/cls"
aapt package -f -M AndroidManifest.xml -S res -A "$B/assets" -I "$ANDROID_JAR" -F "$B/u.apk"
(cd "$B" && aapt add u.apk classes.dex >/dev/null)
zipalign -f 4 "$B/u.apk" "$B/a.apk"
apksigner sign --ks "$KEYSTORE" --ks-pass env:KEYPASS --out "$B/betonara.apk" "$B/a.apk"
