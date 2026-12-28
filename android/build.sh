#!/bin/bash
# Pravi potpisan APK. Treba: aapt, zipalign, apksigner, dalvik-exchange (Ubuntu paketi), JDK, npm.
# ANDROID_JAR = android.jar (API 34), KEYSTORE = ključ za potpis (ne ide u repozitorij), KEYPASS = lozinka
set -euo pipefail
cd "$(dirname "$0")"; : "${ANDROID_JAR:?}" "${KEYSTORE:?}" "${KEYPASS:?}"
B=build; rm -rf "$B"; mkdir -p "$B"/{cls,assets/fonts,npm}
cp ../app.js ../plan.js "$B/assets/"
(cd "$B/npm" && npm pack --silent @fontsource/fira-sans@5.3.1 >/dev/null && tar xzf ./*.tgz)
for w in 400 500 600 700; do for s in latin-ext latin; do
  cp "$B/npm/package/files/fira-sans-$s-$w-normal.woff2" "$B/assets/fonts/"
  r=$([ $s = latin ] && echo 'U+0000-00FF,U+2000-206F,U+2122,U+2190-21FF,U+2212' || echo 'U+0100-02BA,U+1E00-1E9F,U+20A0-20C0')
  echo "@font-face{font-family:'Fira Sans';font-weight:$w;src:url(fonts/fira-sans-$s-$w-normal.woff2) format('woff2');unicode-range:$r}"
done; done > "$B/assets/fonts.css"
cp "$B/npm/package/files/fira-sans-cyrillic-700-normal.woff2" "$B/assets/fonts/"
echo "@font-face{font-family:'Fira Sans';font-weight:700;src:url(fonts/fira-sans-cyrillic-700-normal.woff2) format('woff2');unicode-range:U+0400-045F}" >> "$B/assets/fonts.css"
mkdir "$B/npm/gv"; (cd "$B/npm/gv" && npm pack --silent @fontsource/great-vibes@5.2.5 >/dev/null && tar xzf ./*.tgz)
for s in latin-ext latin; do
  cp "$B/npm/gv/package/files/great-vibes-$s-400-normal.woff2" "$B/assets/fonts/"
  r=$([ $s = latin ] && echo 'U+0000-00FF' || echo 'U+0100-02BA')
  echo "@font-face{font-family:'Great Vibes';font-weight:400;src:url(fonts/great-vibes-$s-400-normal.woff2) format('woff2');unicode-range:$r}"
done >> "$B/assets/fonts.css"
sed 's#<link rel="stylesheet" href="https://fonts.googleapis[^>]*>#<link rel="stylesheet" href="fonts.css">#' ../index.html > "$B/assets/index.html"
grep -q 'href="fonts.css"' "$B/assets/index.html"
# MOJE = privatni početni podsjetnici (js fajl van repozitorija), nije obavezno
if [ -n "${MOJE:-}" ]; then cp "$MOJE" "$B/assets/moje.js"; sed -i 's#<script src="plan.js">#<script src="moje.js"></script>&#' "$B/assets/index.html"; fi
mkdir -p "$B/gen"; aapt package -f -m -J "$B/gen" -M AndroidManifest.xml -S res -I "$ANDROID_JAR"
javac -nowarn --release 8 -cp "$ANDROID_JAR" -d "$B/cls" src/app/trening/emom/*.java "$B"/gen/app/trening/emom/*.java
dalvik-exchange --dex --min-sdk-version=26 --output="$B/classes.dex" "$B/cls"
aapt package -f -M AndroidManifest.xml -S res -A "$B/assets" -I "$ANDROID_JAR" -F "$B/u.apk"
(cd "$B" && aapt add u.apk classes.dex >/dev/null)
zipalign -f 4 "$B/u.apk" "$B/a.apk"
apksigner sign --ks "$KEYSTORE" --ks-pass env:KEYPASS --out "$B/plan-treninga.apk" "$B/a.apk"
