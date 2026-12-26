#!/bin/sh
# For trying the widget out on an emulator or a spare phone, without touching a real table:
#   out/host.apk   shows the widget over the whole screen, the way Samsung's outside screen does. It needs permission once:
#                  adb shell appwidget grantbind --package test.host
#   out/app.apk    the app, but talking to a local copy of the page and the database: $LOCAL, by default http://localhost:8766 (adb reverse tcp:8766 tcp:8766)
# A screen like the one of a Galaxy Z Flip 6 is 748 by 720 at a density of 340.
set -e
cd "$(dirname "$0")"; S=${ANDROID_HOME:?where is the Android SDK}; T=$(ls -d "$S"/build-tools/* | tail -1); J=$(ls "$S"/platforms/*/android.jar | tail -1); LOCAL=${LOCAL:-http://localhost:8766}
O=$PWD/../out/device; K=$O/test.keystore; rm -rf "$O/h" "$O/app"; mkdir -p "$O/h/c" "$O/h/d"
"$T/aapt2" link -o "$O/h/b.apk" -I "$J" --manifest host/AndroidManifest.xml --min-sdk-version 31 --target-sdk-version 34
javac -nowarn -Xlint:-options --release 11 -classpath "$J" -d "$O/h/c" host/src/test/host/*.java; "$T/d8" --release --min-api 31 --lib "$J" --output "$O/h/d" $(find "$O/h/c" -name '*.class')
(cd "$O/h/d" && zip -q ../b.apk classes.dex); "$T/zipalign" -f 4 "$O/h/b.apk" "$O/h/a.apk"
[ -f "$K" ] || keytool -genkeypair -keystore "$K" -storepass testtest -alias t -keyalg RSA -validity 9999 -dname CN=test
"$T/apksigner" sign --ks "$K" --ks-pass pass:testtest --out "$O/host.apk" "$O/h/a.apk"
mkdir -p "$O/app"; cp -r ../../app ../../build.sh "$O/app/"; P=$O/app/app/src/io/github/invinciricker/gofromzero
sed -i "s#https://invinciricker.github.io/go-from-zero/#$LOCAL/go-from-zero/#" "$P/MainActivity.java"
sed -i "s#https://lowazqfccvzciuennado.supabase.co#$LOCAL#" "$P/Table.java"
# the simulated second display of an emulator has number 2, the outside screen of a Flip has number 1
sed -i 's#d.getDisplay(1) != null#d.getDisplay(2) != null#; s#startsWith("SM-F7") ? 1 : -1#startsWith("SM-F7") ? 2 : -1#' "$P/Widget.java"
sed -i 's#android:hasCode="true"#android:hasCode="true" android:usesCleartextTraffic="true" android:debuggable="true"#' "$O/app/app/AndroidManifest.xml"
# without a page that works, the arrows can still be tried: am start -a android.intent.action.VIEW -d 'gofromzero://go/path?less'
sed -i 's#private void spread(Intent i) {#private void spread(Intent i) { if (i != null \&\& i.getData() != null \&\& "less".equals(i.getData().getQuery())) want(false);#' "$P/MainActivity.java"
# an emulator with only this small screen allows a widget no more than one picture of full size: SMALL=1 draws them at half the size, so that all of them go through
[ -z "$SMALL" ] || sed -i 's#float z = pixels / (float) Picture.W;#pixels /= 2; float z = pixels / (float) Picture.W;#' "$P/Widget.java"
KEYSTORE=$K KEYPASS=testtest KEYALIAS=t OUT=$O/build "$O/app/build.sh"; cp "$O/build/go-from-zero.apk" "$O/app.apk"; ls -l "$O"/*.apk
