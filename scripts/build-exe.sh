#!/usr/bin/env bash
# =============================================================================
# 办公小管家 · 电脑版一键打包（生成自带 JRE 的绿色 exe）
# 依赖：JDK 21（需包含 jpackage）
# =============================================================================
set -e
cd "$(dirname "$0")/.."
ROOT="$(pwd)"

echo "[1/4] 编译 Java"
rm -rf build/classes build/jar build/desktop
mkdir -p build/classes build/jar build/desktop
javac -encoding UTF-8 -d build/classes $(find src/main/java -name "*.java")

echo "[2/4] 打包资源与 jar"
cp -r src/main/resources/* build/classes/
jar --create --file build/jar/officebuddy.jar \
  --main-class com.officebuddy.App -C build/classes .

echo "[3/4] jpackage 生成 exe（内置运行时，约 160MB）"
jpackage --type app-image \
  --name "办公小管家" \
  --input build/jar \
  --main-jar officebuddy.jar \
  --main-class com.officebuddy.App \
  --dest build/desktop \
  --icon build/icons/app.ico \
  --app-version 2.2.0 \
  --vendor "阳光科技" \
  --description "员工生活服务一体化平台" \
  --java-options "-Dfile.encoding=UTF-8" 2>&1 | tail -3

echo "[4/4] 同步到交付目录"
mkdir -p "电脑版"
rm -rf "电脑版/app" "电脑版/runtime" "电脑版/办公小管家.exe"
cp -r build/desktop/办公小管家/* "电脑版/"

echo ""
echo "✅ 完成： $(pwd)/电脑版/办公小管家.exe"
