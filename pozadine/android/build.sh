#!/bin/bash
# Pravi potpisan APK. Treba: JDK i Android SDK (platforms/android-34 i build-tools).
# ANDROID_HOME = SDK, KEYSTORE = ključ za potpis (ne ide u repozitorij), KEYPASS = lozinka
set -euo pipefail
cd "$(dirname "$0")"; : "${ANDROID_HOME:?}" "${KEYSTORE:?}" "${KEYPASS:?}"; export KEYPASS
J="$ANDROID_HOME/platforms/android-34/android.jar"
T=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)
B=build; rm -rf "$B"; mkdir -p "$B"/{cls,assets,gen}
cp ../index.html ../app.js "$B/assets/"
"$T/aapt2" compile --dir res -o "$B/res.zip"
"$T/aapt2" link -I "$J" --manifest AndroidManifest.xml -A "$B/assets" --java "$B/gen" -o "$B/u.apk" "$B/res.zip"
javac -encoding UTF-8 -Xlint:-options --release 8 -cp "$J" -d "$B/cls" $(find "$B/gen" src -name '*.java')
"$T/d8" --release --min-api 28 --lib "$J" --output "$B" $(find "$B/cls" -name '*.class')
(cd "$B" && zip -qj u.apk classes.dex)
"$T/zipalign" -f 4 "$B/u.apk" "$B/a.apk"
"$T/apksigner" sign --ks "$KEYSTORE" --ks-pass env:KEYPASS --out "$B/pozadine.apk" "$B/a.apk"
