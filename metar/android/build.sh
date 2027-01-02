#!/bin/bash
# Pravi potpisan APK aplikacije Metar. Treba: aapt, zipalign, apksigner (Ubuntu paketi), JDK, npm, curl i pristup sajtu dl.google.com (ARCore i R8).
# ANDROID_JAR = android.jar (API 34; može i android-all 14 s Mavena), KEYSTORE = ključ za potpis (ne ide u repozitorij), KEYPASS = lozinka
set -euo pipefail
cd "$(dirname "$0")"; : "${ANDROID_JAR:?}" "${KEYSTORE:?}" "${KEYPASS:?}"
ARCORE=1.58.0 R8=8.13.25 MVN=https://dl.google.com/dl/android/maven2
B=build; rm -rf "$B"; mkdir -p "$B"/{cls,assets/fonts,npm,gen,ar,lib}
cp ../index.html ../app.js ../racun.js "$B/assets/"
(cd "$B/npm" && npm pack --silent @fontsource/barlow@5.2.5 >/dev/null && tar xzf ./*.tgz)
for w in 500 600 700; do for s in latin-ext latin; do
  cp "$B/npm/package/files/barlow-$s-$w-normal.woff2" "$B/assets/fonts/"
  r=$([ $s = latin ] && echo 'U+0000-00FF,U+2000-206F,U+20AC,U+2122,U+2212' || echo 'U+0100-02BA,U+1E00-1E9F')
  echo "@font-face{font-family:'Barlow';font-weight:$w;src:url(fonts/barlow-$s-$w-normal.woff2) format('woff2');unicode-range:$r}"
done; done > "$B/assets/fonts.css"
curl -sSf -o "$B/core.aar" "$MVN/com/google/ar/core/$ARCORE/core-$ARCORE.aar" & curl -sSf -o "$B/r8.jar" "$MVN/com/android/tools/r8/$R8/r8-$R8.jar" & wait
unzip -qo "$B/core.aar" -d "$B/ar"
for a in arm64-v8a armeabi-v7a; do cp -r "$B/ar/jni/$a" "$B/lib/"; done
RES=(-S res -S "$B/ar/res" --auto-add-overlay --extra-packages com.google.ar.core)
aapt package -f -M AndroidManifest.xml "${RES[@]}" -I "$ANDROID_JAR" -J "$B/gen"
javac -encoding UTF-8 -nowarn --release 8 -cp "$ANDROID_JAR:$B/ar/classes.jar" -d "$B/cls" $(find "$B/gen" -name R.java) src/app/metar/*.java
java -cp "$B/r8.jar" com.android.tools.r8.D8 --release --min-api 26 --lib "$ANDROID_JAR" --classpath "$B/ar/classes.jar" --output "$B" "$B/ar/classes.jar" $(find "$B/cls" -name '*.class')
aapt package -f -M AndroidManifest.xml "${RES[@]}" -A "$B/assets" -I "$ANDROID_JAR" -F "$B/u.apk"
(cd "$B" && aapt add u.apk classes.dex lib/*/*.so >/dev/null)
zipalign -f 4 "$B/u.apk" "$B/a.apk"
apksigner sign --ks "$KEYSTORE" --ks-pass env:KEYPASS --out "$B/metar.apk" "$B/a.apk"
