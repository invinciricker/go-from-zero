#!/bin/sh
# Builds go-from-zero.apk with nothing but the Android build tools: no Gradle, no libraries.
#   ANDROID_HOME   the SDK, with platforms/android-36 and build-tools/36.0.0
#   KEYSTORE       the signing key (made on first use if it isn't there), KEYPASS its password, KEYALIAS its name
set -e
cd "$(dirname "$0")"
SDK=${ANDROID_HOME:?where is the Android SDK}; T=$(ls -d "$SDK"/build-tools/* | tail -1); J=$(ls "$SDK"/platforms/*/android.jar | tail -1)
KEYSTORE=${KEYSTORE:-$HOME/go-from-zero.keystore}; KEYPASS=${KEYPASS:-go-from-zero}; KEYALIAS=${KEYALIAS:-go}
O=${OUT:-build}; rm -rf "$O"; mkdir -p "$O/gen" "$O/classes" "$O/dex"
"$T/aapt2" compile --dir app/res -o "$O/res.zip"
"$T/aapt2" link -o "$O/base.apk" -I "$J" --manifest app/AndroidManifest.xml --java "$O/gen" -A app/assets --min-sdk-version 31 --target-sdk-version 34 --version-code "${CODE:-1}" --version-name "${NAME:-1.0}" "$O/res.zip"
javac -nowarn -Xlint:-options --release 11 -classpath "$J" -d "$O/classes" $(find app/src "$O/gen" -name '*.java')
"$T/d8" --release --min-api 31 --lib "$J" --output "$O/dex" $(find "$O/classes" -name '*.class')
cp "$O/base.apk" "$O/all.apk"; (cd "$O/dex" && zip -q -X ../all.apk classes.dex)
"$T/zipalign" -f -P 16 4 "$O/all.apk" "$O/aligned.apk"
[ -f "$KEYSTORE" ] || keytool -genkeypair -keystore "$KEYSTORE" -storepass "$KEYPASS" -keypass "$KEYPASS" -alias "$KEYALIAS" -keyalg RSA -keysize 3072 -validity 20000 -dname "CN=Go from zero"
"$T/apksigner" sign --ks "$KEYSTORE" --ks-pass "pass:$KEYPASS" --ks-key-alias "$KEYALIAS" --out "$O/go-from-zero.apk" "$O/aligned.apk"
"$T/apksigner" verify --min-sdk-version 31 "$O/go-from-zero.apk"; ls -l "$O/go-from-zero.apk"
