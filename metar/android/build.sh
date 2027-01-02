#!/bin/bash
# Pravi potpisan APK aplikacije Metar. Treba: aapt, zipalign, apksigner, dalvik-exchange (Ubuntu paketi), JDK, npm.
# ANDROID_JAR = android.jar (API 34; može i android-all 14 s Mavena), KEYSTORE = ključ za potpis (ne ide u repozitorij), KEYPASS = lozinka
set -euo pipefail
cd "$(dirname "$0")"; : "${ANDROID_JAR:?}" "${KEYSTORE:?}" "${KEYPASS:?}"
B=build; rm -rf "$B"; mkdir -p "$B"/{cls,assets/fonts,npm,gen}
cp ../index.html ../app.js ../racun.js "$B/assets/"
(cd "$B/npm" && npm pack --silent @fontsource/barlow@5.2.5 >/dev/null && tar xzf ./*.tgz)
for w in 500 600 700; do for s in latin-ext latin; do
  cp "$B/npm/package/files/barlow-$s-$w-normal.woff2" "$B/assets/fonts/"
  r=$([ $s = latin ] && echo 'U+0000-00FF,U+2000-206F,U+20AC,U+2122,U+2212' || echo 'U+0100-02BA,U+1E00-1E9F')
  echo "@font-face{font-family:'Barlow';font-weight:$w;src:url(fonts/barlow-$s-$w-normal.woff2) format('woff2');unicode-range:$r}"
done; done > "$B/assets/fonts.css"
aapt package -f -M AndroidManifest.xml -S res -I "$ANDROID_JAR" -J "$B/gen"
javac -encoding UTF-8 -nowarn --release 8 -cp "$ANDROID_JAR" -d "$B/cls" $(find "$B/gen" -name R.java) src/app/metar/*.java
dalvik-exchange --dex --min-sdk-version=26 --output="$B/classes.dex" "$B/cls"
aapt package -f -M AndroidManifest.xml -S res -A "$B/assets" -I "$ANDROID_JAR" -F "$B/u.apk"
(cd "$B" && aapt add u.apk classes.dex >/dev/null)
zipalign -f 4 "$B/u.apk" "$B/a.apk"
apksigner sign --ks "$KEYSTORE" --ks-pass env:KEYPASS --out "$B/metar.apk" "$B/a.apk"
