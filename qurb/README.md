# قُرب — تطبيق مراسلة فورية

تطبيق مراسلة عربي (RTL) بمراسلة لحظية حقيقية عبر Socket.IO، مع مؤشر كتابة، حالة الاتصال، وإشعارات قراءة.
يعمل كتطبيق ويب ويُبنى كملف Android APK عبر Capacitor.

## البنية

```
qurb/
├── server/            Express + Prisma + PostgreSQL + Socket.IO
│   ├── prisma/        مخطط البيانات والبيانات التجريبية
│   └── src/
│       ├── routes/    auth · users · conversations
│       ├── realtime.js  الرسائل الفورية والحضور والكتابة
│       └── index.js
├── client/            React 18 + Vite 6 + TailwindCSS (RTL)
│   ├── src/pages/     Auth · Chats · ChatRoom · NewChat · Profile
│   ├── assets/        مصادر الأيقونة وشاشة البداية (SVG)
│   └── android/       مشروع Capacitor المولَّد (غير مُتتبَّع في git)
└── scripts/
    ├── build-apk.sh   بناء ملف APK كامل داخل Docker
    └── make-assets.mjs
```

## التشغيل

الخدمات مُعرَّفة في بيئة Base44: `qurb-db` · `qurb-api` (منفذ 4100) · `qurb-web` (منفذ 3000).

## حسابات التجربة

| البريد | كلمة المرور |
| --- | --- |
| `qurb@demo.app` | `qurb1234` |
| `sara@demo.app` | `qurb1234` |
| `khaled@demo.app` | `qurb1234` |
| `layan@demo.app` | `qurb1234` |

افتح حسابين في متصفحين مختلفين لرؤية المراسلة الفورية بينهما.

## بناء ملف APK

```bash
./qurb/scripts/build-apk.sh https://<عنوان-الخادم>
```

- العنوان الممرَّر يُدمج في التطبيق كخادم افتراضي (`VITE_DEFAULT_SERVER_URL`)، ويمكن تغييره لاحقاً من شاشة الدخول أو من الملف الشخصي داخل التطبيق.
- الناتج: `qurb/client/android/app/build/outputs/apk/debug/app-debug.apk`
- يحتاج Docker فقط؛ تُنزَّل أدوات Android SDK مرة واحدة داخل حجم `qurb_android_sdk`.
- الملف موقَّع بمفتاح debug، لذا يُثبَّت بالتثبيت المباشر (Install from unknown sources) وليس للنشر على Google Play.
