#!/usr/bin/env bash
# =============================================================================
# 办公小管家 · APK 一键打包（无需 Android Studio / Gradle）
# 依赖：JDK 21 + Android SDK build-tools 34 + platforms;android-34
#
# 说明：aapt2 对中文路径支持不佳，因此先把工程拷贝到系统临时目录（纯英文路径）
#      再编译，最后把成品 APK 拷回项目 build/apk。
# =============================================================================
set -e
cd "$(dirname "$0")/.."
ROOT="$(pwd)"
SDK="${ANDROID_SDK_ROOT:-$HOME/AppData/Local/Android/Sdk}"
BT="$SDK/build-tools/34.0.0"
AJ="$SDK/platforms/android-34/android.jar"
TMPU="$(cygpath -u "${TEMP:-/tmp}" 2>/dev/null || echo /tmp)"
SDKDIR="$TMPU/officebuddy-apk"
# d8 / apksigner 是 Java 程序，必须使用 JDK 11+ 运行（这里统一用 JDK17）
export JAVA_HOME="$(cygpath -w "/d/Environment/jdk-17.0.17+10")"
OUT="$ROOT/build/apk"

if [ ! -f "$BT/aapt2.exe" ]; then
  echo "找不到 aapt2，请检查 SDK 路径：$BT"
  exit 1
fi

echo "[1/7] 准备临时工作目录（规避中文路径）"
rm -rf "$SDKDIR"
mkdir -p "$SDKDIR/build/compiled" "$SDKDIR/build/classes" "$SDKDIR/build/dex"
cp -r "$ROOT/android/app/src/main/java" "$SDKDIR/java"
cp -r "$ROOT/android/app/src/main/res" "$SDKDIR/res"
cp "$ROOT/android/app/src/main/AndroidManifest.xml" "$SDKDIR/AndroidManifest.xml"
mkdir -p "$SDKDIR/assets"
cp -r "$ROOT/src/main/resources/web" "$SDKDIR/assets/www"

echo "[2/7] 清理输出目录"
rm -rf "$OUT"
mkdir -p "$OUT"

echo "[3/7] aapt2 compile 资源"
"$BT/aapt2.exe" compile --dir "$SDKDIR/res" -o "$SDKDIR/build/compiled/res.zip"

echo "[4/7] aapt2 link（含 assets）"
"$BT/aapt2.exe" link \
  -o "$SDKDIR/build/base.apk" \
  -I "$AJ" \
  --manifest "$SDKDIR/AndroidManifest.xml" \
  -R "$SDKDIR/build/compiled/res.zip" \
  -A "$SDKDIR/assets" \
  --min-sdk-version 24 \
  --target-sdk-version 34 \
  --auto-add-overlay

echo "[5/7] javac + d8 生成 classes.dex"
# 说明：build-tools 34 的 d8（8.2.2）只支持到 class 61（JDK17），
#       JDK21 编译会产出 class 65（d8 报 Unsupported class file major version 65），
#       而 JDK21 用 --release 8 编译匿名内部类又会生成空 InnerClasses 属性（d8 NPE）。
#       —— 因此 Android 端固定用 JDK 17 的 javac 编译（class 61，d8 兼容且无该 bug）。
JAVAC17="/d/Environment/jdk-17.0.17+10/bin/javac.exe"
if [ -f "$JAVAC17" ]; then
  "$JAVAC17" -encoding UTF-8 -nowarn -cp "$AJ" \
    -d "$SDKDIR/build/classes" \
    $(find "$SDKDIR/java" -name "*.java")
else
  echo "未找到 JDK17（$JAVAC17），请先安装以编译 Android 端"
  exit 1
fi

"$BT/d8.bat" --lib "$AJ" --min-api 24 --output "$SDKDIR/build/dex" \
  $(find "$SDKDIR/build/classes" -name "*.class")

echo "[6/7] 合并 dex（保持 resources.arsc 不压缩）"
python "$ROOT/scripts/merge-apk.py" "$SDKDIR/build/base.apk" "$SDKDIR/build/dex/classes.dex" "$SDKDIR/build/unsigned.apk"

echo "[7/7] zipalign + 签名"
"$BT/zipalign.exe" -f -p 4 "$SDKDIR/build/unsigned.apk" "$SDKDIR/build/aligned.apk"

KS="$ROOT/build/keystore/officebuddy.keystore"
if [ ! -f "$KS" ]; then
  mkdir -p "$(dirname "$KS")"
  echo "  生成签名证书（首次运行，之后复用）"
  keytool -genkeypair -v -keystore "$KS" -alias officebuddy \
    -keyalg RSA -keysize 2048 -validity 36500 \
    -storepass officebuddy -keypass officebuddy \
    -dname "CN=Office Buddy, OU=Digital, O=Yango Tech, L=Shanghai, ST=Shanghai, C=CN" >/dev/null 2>&1
fi

"$BT/apksigner.bat" sign \
  --ks "$KS" --ks-key-alias officebuddy \
  --ks-pass pass:officebuddy --key-pass pass:officebuddy \
  --out "$OUT/办公小管家.apk" \
  "$SDKDIR/build/aligned.apk"

echo ""
echo "✅ 打包完成： $OUT/办公小管家.apk"
ls -lh "$OUT/办公小管家.apk"
"$BT/aapt2.exe" dump badging "$OUT/办公小管家.apk" 2>/dev/null | head -4 || true
