#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")"
: "${BT:=$ANDROID_HOME/build-tools/35.0.0}"
: "${SDK:=$ANDROID_HOME/platforms/android-35/android.jar}"
: "${KEYSTORE:?Set KEYSTORE to your local signing file}"
: "${PASS:?Set PASS for signing}"
export PASS
out=$(mktemp -d)
echo "Build in $out"
"$BT/aapt2" compile --dir res -o "$out/res.zip"
"$BT/aapt2" link -I "$SDK" --manifest AndroidManifest.xml -A assets -o "$out/base.apk" "$out/res.zip"
if [ -n "${ECJ:-}" ]; then
 java -jar "$ECJ" -encoding UTF-8 -8 -proc:none -bootclasspath "$SDK:$BT/core-lambda-stubs.jar" -d "$out/classes" src/*.java
else
 javac -encoding UTF-8 -source 8 -target 8 -bootclasspath "$SDK:$BT/core-lambda-stubs.jar" -d "$out/classes" src/*.java
fi
"$BT/d8" --lib "$SDK" --min-api 26 --output "$out" "$out"/classes/cn/qingbi/pocket/*.class
(cd "$out"; zip -q base.apk classes.dex)
"$BT/zipalign" -f 4 "$out/base.apk" "$out/aligned.apk"
"$BT/apksigner" sign --ks "$KEYSTORE" --ks-pass env:PASS --key-pass env:PASS --out Bijia.apk "$out/aligned.apk"
"$BT/apksigner" verify --verbose Bijia.apk
