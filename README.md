# تطبيق التجمع – الغربية

- **الموقع (PWA):** https://elsayedabosama1-cmyk.github.io/tagammu-gharbia/
- **لوحة الإدارة:** https://elsayedabosama1-cmyk.github.io/tagammu-gharbia/admin.html
- **تطبيق أندرويد:** من Releases ← `tagammu-apk` ← `tagammu-gharbia.apk`

البيانات في `data/public-data.json` والصور في `photos/`، ولوحة الإدارة بتكتب فيهم مباشرة.

## نسخة 1.3
- اتشال الـWorker اللي كان بيسأل السيرفر كل ربع ساعة، ومعاه أذون
  `POST_NOTIFICATIONS` و`WAKE_LOCK` و`RECEIVE_BOOT_COMPLETED` و`FOREGROUND_SERVICE`.
  التطبيق دلوقتي بيطلب إذن واحد بس: `INTERNET`، والتحديث بيحصل كل ما التطبيق يفتح.
- قسم «خدمة المواطنين» فيه تواصل حقيقي: صفحة الحزب على فيسبوك وصفحة النائب. مفيش إيميل رسمي، فمفيش زرار شكوى بالإيميل.
- التطبيق بقى من غير أي مكتبات خارجية (مفيش AndroidX)، فحجمه أصغر وبنية أبسط.

## التوقيع
مفتاح التوقيع **مش** موجود في المستودع. الـworkflow بياخده من GitHub Secrets:
`TAGAMMU_KEYSTORE_BASE64` و`TAGAMMU_KEYSTORE_PASSWORD`. احتفظ بنسخة من ملف المفتاح وكلمة السر في مكان آمن:
لو ضاعوا، مش هينفع تطلع تحديث يتثبت فوق التطبيق الموجود.

الـworkflow بيبني `assembleRelease` (بمفتاح الـrelease) وبيبعت الـAPK على Release اسمه `tagammu-apk`.

## أمان لوحة الإدارة
- الدخول بمفتاح GitHub بتاعك، والمفتاح بيتخزّن في `sessionStorage`: بيفضل معاك لحد ما تقفل التاب أو تدوس «خروج»، وبعد كده بيتمسح. أي نسخة قديمة كانت محفوظة في `localStorage` بتتمسح أول ما الصفحة تفتح.
- المفتاح لازم يكون **fine-grained** على مستودع `tagammu-gharbia` لوحده، بصلاحية `Contents: Read and write` وبمدة انتهاء **٣٠ يوم**. أي صلاحية زيادة على مستودعات تانية بتخلي أي ثغرة في الصفحة خطر على كل المستودعات.
- الصفحة العامة ولوحة الإدارة على نفس الأصل، فأي قيمة جاية من البيانات بتتحقن في HTML بعد تأمين: `esc()` للنص و`attr()` للقيم جوه الخصائص (شوف `tests/escaping.test.mjs`).
