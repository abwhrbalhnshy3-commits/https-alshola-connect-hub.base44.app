#!/bin/sh
# Builds an installable Android APK for قُرب.
#
# Usage:  ./qurb/scripts/build-apk.sh [default-server-url]
#
# 1. builds the web client and the PNG brand assets
# 2. creates / syncs the Capacitor Android project
# 3. generates the launcher icons and splash screens
# 4. compiles a debug APK with the Android SDK + JDK 17 in Docker
#
# Output: qurb/client/android/app/build/outputs/apk/debug/app-debug.apk
set -e

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
CLIENT="$ROOT/qurb/client"
SERVER_URL="${1:-${VITE_DEFAULT_SERVER_URL:-}}"
SDK_VOLUME="qurb_android_sdk"
NODE_IMAGE="node:22-bookworm"

echo "==> 1/4 بناء واجهة الويب (الخادم الافتراضي: ${SERVER_URL:-نفس الأصل})"
docker run --rm \
  -v "$CLIENT":/app \
  -v qurb_apk_node_modules:/app/node_modules \
  -w /app \
  -e VITE_DEFAULT_SERVER_URL="$SERVER_URL" \
  "$NODE_IMAGE" \
  sh -ec 'npm install --no-audit --no-fund && node scripts/make-assets.mjs && npm run build'

echo "==> 2/4 مزامنة مشروع أندرويد (Capacitor)"
docker run --rm \
  -v "$CLIENT":/app \
  -v qurb_apk_node_modules:/app/node_modules \
  -w /app \
  "$NODE_IMAGE" \
  sh -ec 'if [ ! -d android ]; then npx cap add android; fi; npx cap sync android; sed -i -E "s/versionCode [0-9]+$/versionCode 4/; s/versionName \"[0-9.]+\"/versionName \"1.3.0\"/" android/app/build.gradle'

echo "==> 3/4 توليد الأيقونة وشاشة البداية"
docker run --rm \
  -v "$CLIENT":/app \
  -v qurb_apk_node_modules:/app/node_modules \
  -w /app \
  "$NODE_IMAGE" \
  sh -ec 'npx @capacitor/assets generate --android --iconBackgroundColor "#070C10" --splashBackgroundColor "#070C10" || echo "تحذير: تعذّر توليد الأيقونة، سيُستخدم الافتراضي"'

echo "==> 4/4 ترجمة APK"
if ! docker volume inspect "$SDK_VOLUME" >/dev/null 2>&1; then
  docker volume create "$SDK_VOLUME" >/dev/null
fi
docker run --rm \
  -v "$CLIENT":/app \
  -v qurb_apk_node_modules:/app/node_modules \
  -v "$SDK_VOLUME":/sdk \
  -v qurb_gradle_cache:/root/.gradle \
  -w /app/android \
  -e ANDROID_HOME=/sdk \
  -e ANDROID_SDK_ROOT=/sdk \
  eclipse-temurin:17-jdk \
  sh -ec 'chmod +x ./gradlew && ./gradlew assembleDebug --no-daemon -q'

echo "==> تم: $CLIENT/android/app/build/outputs/apk/debug/app-debug.apk"
