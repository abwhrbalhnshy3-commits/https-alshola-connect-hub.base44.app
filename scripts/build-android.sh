#!/usr/bin/env bash
# بناء حزمة تثبيت أندرويد (APK) لتطبيق تواصل شات.
# يحتاج Docker فقط. الناتج: client/android/app/build/outputs/apk/debug/app-debug.apk
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
CLIENT="$ROOT/client"
API_URL="${VITE_API_URL:-}"

echo "▶ بناء الواجهة ومزامنة مشروع أندرويد..."
docker run --rm \
  -v "$CLIENT:/app" -w /app \
  -e CI=true -e VITE_API_URL="$API_URL" \
  node:22 \
  sh -ec '
    npm ci --no-audit --no-fund
    npm run build
    if [ ! -d android ]; then npx cap add android; fi
    npx cap sync android
  '

echo "▶ إضافة أذونات الكاميرا والميكروفون..."
docker run --rm \
  -v "$CLIENT:/app" -v "$ROOT/scripts:/scripts:ro" -w /app \
  node:22 \
  sh -ec 'cp /scripts/patch-android.mjs /tmp/patch-android.mjs && node /tmp/patch-android.mjs'

echo "▶ بناء APK..."
docker run --rm \
  -v "$CLIENT:/app" -w /app/android \
  -e ANDROID_HOME=/opt/android-sdk -e ANDROID_SDK_ROOT=/opt/android-sdk \
  apk-builder:latest \
  sh -ec 'chmod +x gradlew && ./gradlew assembleDebug --no-daemon'

APK="$CLIENT/android/app/build/outputs/apk/debug/app-debug.apk"
if [ -f "$APK" ]; then
  echo "✅ جاهز: $APK"
  ls -lh "$APK"
else
  echo "❌ لم يُنتج ملف APK"
  exit 1
fi
