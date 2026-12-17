#!/usr/bin/env bash
# হিসাব অ্যান্ড্রয়েড APK বিল্ড স্ক্রিপ্ট (Gradle ছাড়া, শুধু Android SDK build-tools দিয়ে)
# প্রয়োজন: JDK 17+, Android SDK platform 23 এবং build-tools (aapt, dx, zipalign, apksigner)
#   Ubuntu: sudo apt install android-sdk-build-tools android-sdk-platform-23 apksigner zipalign
# ব্যবহার: ./android/build.sh  [keystore পাথ]   → android/build/hisab.apk
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"
SDK="${ANDROID_SDK:-/usr/lib/android-sdk}"
BT="${BUILD_TOOLS:-$(ls -d "$SDK"/build-tools/*/ | grep -v debian | sort -V | tail -1)}"
BT="${BT%/}"
PLATFORM="${ANDROID_JAR:-$SDK/platforms/android-23/android.jar}"
KEYSTORE="${1:-${KEYSTORE:-$HERE/debug.keystore}}"
OUT="$HERE/build"

rm -rf "$OUT"
mkdir -p "$OUT/gen" "$OUT/classes" "$OUT/assets/www/icons"

# 1) ওয়েব অ্যাপের ফাইল assets-এ কপি
cp "$ROOT/index.html" "$ROOT/manifest.webmanifest" "$OUT/assets/www/"
cp "$ROOT"/icons/*.png "$OUT/assets/www/icons/"

# 2) রিসোর্স কম্পাইল (R.java)
"$BT/aapt" package -f -m -J "$OUT/gen" -M "$HERE/AndroidManifest.xml" -S "$HERE/res" -I "$PLATFORM"

# 3) Java কম্পাইল
javac -nowarn -Xlint:-options -source 8 -target 8 -encoding UTF-8 \
  -bootclasspath "$PLATFORM" -classpath "$PLATFORM" -d "$OUT/classes" \
  "$OUT"/gen/com/tanvirtarif/hisab/R.java "$HERE"/src/com/tanvirtarif/hisab/*.java

# 4) DEX
"$BT/dx" --dex --min-sdk-version=21 --output="$OUT/classes.dex" "$OUT/classes"

# 5) APK প্যাকেজ (রিসোর্স + assets + dex)
"$BT/aapt" package -f -M "$HERE/AndroidManifest.xml" -S "$HERE/res" -A "$OUT/assets" \
  -I "$PLATFORM" -F "$OUT/hisab-unsigned.apk"
( cd "$OUT" && "$BT/aapt" add hisab-unsigned.apk classes.dex >/dev/null )

# 6) zipalign + সাইন
"$BT/zipalign" -f -p 4 "$OUT/hisab-unsigned.apk" "$OUT/hisab-aligned.apk"
if [ ! -f "$KEYSTORE" ]; then
  keytool -genkeypair -keystore "$KEYSTORE" -storepass android -keypass android \
    -alias hisab -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=Hisab, O=Hisab, C=BD" >/dev/null 2>&1
fi
"$BT/apksigner" sign --ks "$KEYSTORE" --ks-pass pass:android --key-pass pass:android \
  --ks-key-alias hisab --out "$OUT/hisab.apk" "$OUT/hisab-aligned.apk"
"$BT/apksigner" verify "$OUT/hisab.apk"
echo "APK তৈরি: $OUT/hisab.apk"
