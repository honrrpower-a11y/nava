# راه‌اندازی اتصال مستقیم Google Search Console در NAVA

این اتصال با OAuth 2.0 وب‌سرور و فقط با مجوز خواندنی زیر کار می‌کند:

`https://www.googleapis.com/auth/webmasters.readonly`

## پیش‌نیاز انتشار عمومی

در حال حاضر آدرس فرانت‌اند NAVA و Worker از دامنه‌های اشتراکی GitHub Pages و `workers.dev` استفاده می‌کنند. برای تأیید OAuth عمومی گوگل، باید دامنه‌ای داشته باشید که مالکیت آن را بتوانید در Google Search Console تأیید کنید. بنابراین پیش از فعال‌سازی برای همه کاربران:

1. یک دامنه اختصاصی تحت مالکیت خودتان به فرانت‌اند NAVA متصل کنید.
2. یک زیردامنه API مانند `api.example.com` را به Worker `nava-music-api` متصل کنید.
3. مقدار `ALLOWED_ORIGIN` در `modules/config.js` را به Origin واقعی فرانت‌اند تغییر دهید.
4. صفحه اصلی و `privacy.html` را روی همان دامنه عمومی منتشر کنید.

از `workers.dev` یا دامنه اشتراکی `github.io` به‌عنوان دامنه تأییدشده OAuth استفاده نکنید.

## ساخت OAuth Client در Google Cloud

1. در Google Cloud Console یک پروژه برای NAVA بسازید.
2. Google Search Console API را فعال کنید.
3. صفحه OAuth consent / Google Auth Platform را تکمیل کنید: نام برنامه NAVA، ایمیل پشتیبانی، دامنه اصلی، صفحه اصلی، سیاست حریم خصوصی و ایمیل توسعه‌دهنده.
4. در Data Access فقط scope خواندنی Search Console را اضافه کنید: `https://www.googleapis.com/auth/webmasters.readonly`.
5. برای OAuth Client نوع Web application بسازید.
6. در Authorized redirect URIs دقیقاً این نشانی را با دامنه API واقعی ثبت کنید:
   `https://api.example.com/gsc/callback`
7. شناسه Client و Client Secret را نگه دارید. آن‌ها را در کد یا فایل‌های مخزن قرار ندهید.

گوگل ممکن است برای انتشار عمومی، تأیید برند و بررسی دسترسی داده را لازم بداند. تا قبل از تکمیل بررسی، دسترسی کاربران عمومی را فعال نکنید.

## تولید کلید رمزنگاری توکن

با Node.js 22 یک کلید ۳۲ بایتی Base64URL بسازید:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

این کلید را امن نگه دارید. تغییر آن بدون مهاجرت رمزنگاری، اتصال‌های ذخیره‌شده قبلی را غیرقابل رمزگشایی می‌کند.

## مقادیر موردنیاز Worker

این پنج مقدار باید به‌صورت Secret در Worker ثبت شوند:

- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `GSC_TOKEN_ENCRYPTION_KEY`
- `GSC_REDIRECT_URI` — همان URI ثبت‌شده در Google Cloud، مانند `https://api.example.com/gsc/callback`
- `NAVA_APP_URL` — نشانی عمومی صفحه NAVA، مانند `https://example.com/`

همچنین باید Secretهای موجود `CLOUDFLARE_API_TOKEN` و `CLOUDFLARE_ACCOUNT_ID` برای انتشار در GitHub Actions فعال باشند.

برای ثبت مستقیم در Cloudflare با Wrangler:

```bash
npx wrangler secret put GOOGLE_CLIENT_ID --config=wrangler.jsonc
npx wrangler secret put GOOGLE_CLIENT_SECRET --config=wrangler.jsonc
npx wrangler secret put GSC_TOKEN_ENCRYPTION_KEY --config=wrangler.jsonc
npx wrangler secret put GSC_REDIRECT_URI --config=wrangler.jsonc
npx wrangler secret put NAVA_APP_URL --config=wrangler.jsonc
```

مقدار هر Secret را فقط در ورودی امن Wrangler وارد کنید؛ هرگز آن را در Git، پیام، issue یا log قرار ندهید.

## مسیر داده و امنیت

- OAuth state تصادفی، یک‌بارمصرف، زمان‌دار و فقط به شناسه حساب NAVA آغازکننده اتصال وابسته است.
- Refresh token با AES-256-GCM در D1 ذخیره می‌شود.
- توکن دسترسی کوتاه‌مدت فقط در Worker استفاده می‌شود.
- Propertyها از API رسمی گوگل خوانده و انتخاب Property در اتصال همان کاربر ذخیره می‌شود.
- داده‌های گزارش فقط با درخواست کاربر دریافت می‌شوند.
- قطع اتصال، توکن محلی را حذف و درخواست لغو مجوز گوگل را ارسال می‌کند.
- مهاجرت D1 شماره 0013 باید قبل از استفاده از مسیرهای OAuth اعمال شده باشد.

## تست پیش از انتشار عمومی

1. با حساب مالک، اتصال را در حالت تست OAuth بررسی کنید.
2. حسابی را آزمایش کنید که به یک Property دسترسی دارد و حسابی که دسترسی ندارد.
3. بررسی کنید دو حساب NAVA هیچ اتصال یا داده‌ای از یکدیگر نبینند.
4. توکن ذخیره‌شده در D1 باید ciphertext باشد، نه متن خام.
5. قطع اتصال را آزمایش و حذف رکورد و لغو مجوز را بررسی کنید.
6. پس از تأیید گوگل، وضعیت انتشار OAuth را به Production تغییر دهید.
