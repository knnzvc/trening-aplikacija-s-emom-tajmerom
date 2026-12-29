#!/usr/bin/env bash
# Izdanje za Google Play: build/play/gradiliste.aab (za Play Console) i gradiliste-play.apk (isto to, za probu na telefonu).
# Treba: ANDROID_JAR, KEYSTORE, KEYPASS, BUNDLETOOL (bundletool-all.jar), i isti alati kao build.sh uz aapt2.
# Od lične aplikacije se razlikuje po ID-u, nema znakova proizvođača, imenika, interneta ni ugrađene šifre (JAVNA u app.js).
set -euo pipefail
cd "$(dirname "$0")"
ID=${ID:-app.gradiliste.evidencija}
SIFRA=0 AUTOR='' ./build.sh >/dev/null 2>&1 # fontovi i stranica; šifra se ispod izbacuje
P=$PWD/build/play; mkdir -p "$P"/{src,m/{manifest,dex,assets},gen,cls}
cp -r AndroidManifest.xml res src "$P/src/"; cp -r build/assets "$P/"; rm -r "$P/assets/marke"
echo 'self.JAVNA=true;' > "$P/assets/sifra.js"
python3 - "$P" "$ID" <<'PY'
import sys,re,os,shutil
p,id=sys.argv[1:]
for d,_,fs in os.walk(p+'/src'):
    for f in fs:
        if f.endswith(('.java','.xml')):
            q=d+'/'+f; s=open(q,encoding='utf-8').read(); open(q,'w',encoding='utf-8').write(s.replace('app.gradiliste.sati',id))
q=p+'/assets/app.js'; s=open(q,encoding='utf-8').read().replace('app.gradiliste.sati',id); open(q,'w',encoding='utf-8').write(s)
q=p+'/src/AndroidManifest.xml'; s=open(q,encoding='utf-8').read()
def van(r):
    global s
    n=re.subn(r,'',s,flags=re.S); assert n[1]==1,(r,n[1]); s=n[0]
for x in ('INTERNET','READ_CONTACTS','USE_EXACT_ALARM'): van(r'\s*<uses-permission android:name="android.permission.%s"/>'%x)
van(r'\s*<!-- Internet.*?-->'); van(r'\s*<!-- Fajl s gorivom.*?-->.*?</intent-filter>\s*<intent-filter>.*?</intent-filter>')
s,n=re.subn(r'android:versionCode="\d+" android:versionName="[^"]*"','android:versionCode="%s" android:versionName="%s"'%(os.environ.get('KOD','1'),os.environ.get('VERZIJA','1.0')),s); assert n==1
s=s.replace('android:targetSdkVersion="34"','android:targetSdkVersion="36"').replace('android:allowBackup="true"','android:allowBackup="true" android:enableOnBackInvokedCallback="false"'); assert '"36"' in s and 'enableOnBack' in s
open(q,'w',encoding='utf-8').write(s)
for v in ('values',):
    q=p+'/src/res/%s/v.xml'%v; s=open(q,encoding='utf-8').read(); assert 'Градилиште' in s; open(q,'w',encoding='utf-8').write(s.replace('Градилиште','Gradilište'))
PY
cd "$P"
aapt2 compile --dir src/res -o res.zip
aapt2 link --proto-format -o p.zip -I "$ANDROID_JAR" --manifest src/AndroidManifest.xml --java gen res.zip
javac -nowarn --release 8 -cp "$ANDROID_JAR" -d cls $(find gen src/src -name '*.java')
dalvik-exchange --dex --min-sdk-version=26 --output=m/dex/classes.dex cls
(cd m && unzip -q ../p.zip && mv AndroidManifest.xml manifest/ && cp -r ../assets . && zip -qr ../base.zip .)
java -jar "$BUNDLETOOL" build-bundle --modules=base.zip --output=gradiliste.aab
A=$(keytool -list -keystore "$KEYSTORE" -storepass:env KEYPASS 2>/dev/null | sed -n 's/,.*PrivateKeyEntry.*//p' | head -1)
jarsigner -keystore "$KEYSTORE" -storepass:env KEYPASS -sigalg SHA256withRSA -digestalg SHA-256 gradiliste.aab "$A" >/dev/null
java -jar "$BUNDLETOOL" validate --bundle=gradiliste.aab >/dev/null
printf '%s' "$KEYPASS" > pass; java -jar "$BUNDLETOOL" build-apks --bundle=gradiliste.aab --mode=universal --output=u.apks --ks="$KEYSTORE" --ks-key-alias="$A" --ks-pass=file:pass; rm pass
unzip -qo u.apks universal.apk && mv universal.apk gradiliste-play.apk
ls -la gradiliste.aab gradiliste-play.apk
