#!/bin/bash
# Builds an unsigned APK with only the Android SDK tools. It is signed afterwards, away from this public repository.
set -euo pipefail
cd "$(dirname "$0")"; SDK=${ANDROID_HOME:-$ANDROID_SDK_ROOT}; BT=$(ls -d "$SDK"/build-tools/3[4-6]* | sort -V | tail -1); PL=$(ls -d "$SDK"/platforms/android-3[4-6] | sort -V | tail -1)
mkdir -p assets; cp ../../docs/play/index.html assets/game.html; V=$(cat ../version.txt); IFS=. read -r a b c <<<"$V"; rm -rf out; mkdir -p out/cls
"$BT/aapt2" compile --dir res -o out/res.zip
"$BT/aapt2" link -o out/base.apk -I "$PL/android.jar" --manifest AndroidManifest.xml -A assets --min-sdk-version 26 --target-sdk-version 34 --version-code $((a*10000+b*100+c)) --version-name "$V" out/res.zip
javac -source 8 -target 8 -bootclasspath "$PL/android.jar" -d out/cls $(find src -name '*.java')
"$BT/d8" --min-api 26 --lib "$PL/android.jar" --output out $(find out/cls -name '*.class')
(cd out && zip -q base.apk classes.dex); "$BT/zipalign" -f -p 4 out/base.apk out/Harbour-100-unsigned.apk; cp "$BT/lib/apksigner.jar" out/
