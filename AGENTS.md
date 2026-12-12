# AGENTS.md — تواصل شات (Tawasul Chat)

## Project Overview
تطبيق محادثات عربي مستقل (ويب + أندرويد) مبني من الصفر في هذا المستودع. لا يعتمد على أي منصة أو خدمة
خارجية عدا خوادم STUN العامة لوسائط المكالمات.

## Stack
- **Frontend**: React 18 + Vite 6 + TailwindCSS 3, served on port 5173 (mapped to host 3000)
- **Backend**: Express + Prisma ORM, served on port 4000 (internal only, proxied via Vite)
- **Database**: PostgreSQL 16
- **Auth**: JWT stored in localStorage, bcrypt password hashing
- **Calls**: WebRTC (P2P media) + HTTP polling signaling under `/api/calls`

## Architecture
Single-origin setup: Vite dev server proxies `/api` requests to the Express backend. No CORS
configuration needed since all requests go through the same origin.

## Development
```bash
docker compose -f docker-compose.base44.yml up -d --build
```

## Accounts
- No demo/seed data: the database starts empty and users register their own accounts (`/register`).
- The Android build can point at any server at runtime via the login screen's "إعدادات الخادم"
  (stored in `localStorage['tawasul-api-url']`); `VITE_API_URL` is only the default.

## Key Details
- UI is in Arabic with RTL layout (`dir="rtl"`).
- Prisma uses `db push` (not migrations) for dev simplicity — schema changes apply on container restart.
- `prisma/seed.js` is intentionally a no-op: no demo or fake data is ever inserted.
- Vite `allowedHosts: true` to accept the preview's external hostname.
- JWT_SECRET is a fixed dev value in compose environment (not a user secret).
- Background polling stops when the tab is hidden (`document.visibilityState`) to save battery/data.
- Message types: `text`, `image`, `audio` (voice notes are data URLs in `Message.content`).
- Message reactions live in the `Reaction` table; they are returned inside every message payload.
- Calls: `POST /api/calls` creates a `ringing` call; both peers poll `GET /api/calls/:id?since=<signalId>`
  and exchange `offer`/`answer`/`ice`/`end` rows in `CallSignal`. Calls left ringing for 60s are
  auto-marked `missed`. Media never touches the server (P2P); only signaling does.
- Calls are allowed only between users who follow each other (mutual `Follow` rows): `POST /api/calls`
  returns 403 otherwise, `GET /api/calls/contacts` lists the callable contacts, and the chat header
  shows the call buttons only when `conversation.canCall` is true.
- `User.showLastSeen` / `User.readReceipts` are enforced server-side (contacts list and
  `otherLastReadAt` in conversation messages).

## Android APK
Build with `./scripts/build-android.sh` (needs Docker only). The script builds the web bundle, adds the
Capacitor Android project, injects camera/microphone permissions and the runtime permission request
needed for WebRTC calls, then runs Gradle.

```bash
VITE_API_URL="https://<server>" ./scripts/build-android.sh
```
Output: `client/android/app/build/outputs/apk/debug/app-debug.apk` (minSdk 22, targetSdk 34).
`client/android/` and `client/dist/` are gitignored. The bundled URL is only a default — users can
change it at runtime from the login screen ("إعدادات الخادم").
