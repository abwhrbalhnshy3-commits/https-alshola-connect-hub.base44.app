# AGENTS.md — Alshola Connect Hub

## Project Overview
Arabic-language social media platform (محور التواصل) built from scratch in this repo.

## Stack
- **Frontend**: React 18 + Vite 6 + TailwindCSS 3, served on port 5173 (mapped to host 3000)
- **Backend**: Express + Prisma ORM, served on port 4000 (internal only, proxied via Vite)
- **Database**: PostgreSQL 16
- **Auth**: JWT stored in localStorage, bcrypt password hashing

## Architecture
Single-origin setup: Vite dev server proxies `/api` requests to the Express backend. No CORS configuration needed in production since all requests go through the same origin.

## Development
```bash
docker compose -f docker-compose.base44.yml up -d --build
```

## Accounts
- No demo/seed data: the database starts empty and users register their own accounts (`/register`).
- The Android build can point at any server at runtime via the login screen's "إعدادات الخادم" (stored in `localStorage['tawasul-api-url']`); `VITE_API_URL` is only the default.

## Key Details
- UI is in Arabic with RTL layout (`dir="rtl"`)
- Prisma uses `db push` (not migrations) for dev simplicity — schema changes apply on container restart
- `prisma/seed.js` is intentionally a no-op: no demo or fake data is ever inserted
- Vite `allowedHosts: true` to accept the preview's external hostname
- JWT_SECRET is a fixed dev value in compose environment (not a user secret)
- Background polling stops when the tab is hidden (`document.visibilityState`) to save battery/data on phones

## Android APK
The installable app is a Capacitor shell around the built web bundle (`client/`), so the API URL is baked at build time as the default:
```bash
docker run --rm -v "$PWD/client:/app" -w /app -e CI=true -e VITE_API_URL="https://<server>" node:22 \
  sh -ec "npm ci && npm run build && npx cap add android && npx cap sync android"
# then, with JDK 17 + Android SDK 34 (build-tools 34.0.0):
cd client/android && ./gradlew assembleDebug
```
Output: `client/android/app/build/outputs/apk/debug/app-debug.apk` (minSdk 22, targetSdk 34). `client/android/` and `client/dist/` are gitignored. The bundled URL is only a default — users can change it at runtime from the login screen ("إعدادات الخادم").
