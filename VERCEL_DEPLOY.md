# نشر ساحة البلوت على Vercel

## 1) Supabase

1. افتح مشروع Supabase.
2. افتح **SQL Editor**.
3. شغّل الملف `supabase/setup.sql` مرة واحدة.
4. يجب أن تظهر رسالة نجاح.

## 2) GitHub

ارفع محتويات هذا المجلد إلى جذر المستودع. يجب أن تظهر المجلدات التالية بجانب `package.json`:

- `app`
- `components`
- `lib`
- `scripts`
- `supabase`
- `tests`

لا ترفع `node_modules` أو `.next` أو `.env.local`.

## 3) Vercel

أضف متغيري البيئة:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

استخدم المفتاح الذي يبدأ بـ `sb_publishable_` فقط. لا تستخدم `sb_secret_` أو `service_role`.

اترك الإعدادات:

- Framework Preset: Next.js
- Root Directory: `./`
- Install Command: الافتراضي
- Build Command: الافتراضي

ثم اضغط **Deploy**.

## 4) تحقق محلياً

```bash
npm ci
npm run verify
```

يتحقق الأمر من أن ملف القفل لا يحتوي على روابط مستودعات خاصة، ثم يشغّل اختبارات الحسبة، وفحص TypeScript، وبناء الإنتاج.
