# https-alshola-connect-hub.base44.app
منصة تواصل اجتماعية تفاعلية حيث يشارك المستخدمون رقميًا، للتواصل مع الأصدقاء، وشبكة التواصل الاجتماعي عبر واجهة المستخدم المبتكرة. 

## بناء تطبيق أندرويد (APK)

غلاف التطبيق مبني بـ Capacitor (`client/capacitor.config.json`)، والبناء تلقائي عبر GitHub Actions:

1. من تبويب **Actions** في المستودع اختر **Build Android APK** ثم **Run workflow**.
2. بعد انتهاء البناء حمّل `tawasul-chat-apk` من قسم **Artifacts** (يحتوي `app-debug.apk`).
3. لتتصل النسخة المثبّتة بالخادم أضف متغيّر المستودع `VITE_API_URL` برابط الـ API المنشور (مثال: `https://api.example.com`) ثم أعد تشغيل البناء — بدونه يفتح التطبيق واجهته لكن الطلبات تفشل.

البناء محليًا:

```bash
cd client && npm install && npm run build && npx cap add android && npx cap sync android
cd android && ./gradlew assembleDebug
```

