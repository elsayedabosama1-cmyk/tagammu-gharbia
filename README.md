# تطبيق التجمع – الغربية

- **الموقع (PWA):** https://elsayedabosama1-cmyk.github.io/tagammu-gharbia/
- **لوحة الإدارة:** https://elsayedabosama1-cmyk.github.io/tagammu-gharbia/admin.html
- **تطبيق أندرويد:** من Releases ← `tagammu-apk` ← `tagammu-gharbia.apk`

البيانات في `data/public-data.json` والصور في `photos/`، ولوحة الإدارة بتكتب فيهم مباشرة.

## نسخة 1.3
- اتشال الـWorker اللي كان بيسأل السيرفر كل ربع ساعة، ومعاه أذون
  `POST_NOTIFICATIONS` و`WAKE_LOCK` و`RECEIVE_BOOT_COMPLETED` و`FOREGROUND_SERVICE`.
  التطبيق دلوقتي بيطلب إذن واحد بس: `INTERNET`، والتحديث بيحصل كل ما التطبيق يفتح.
- قسم «خدمة المواطنين» بقى فيه تواصل حقيقي: صفحة الحزب على فيسبوك، صفحة النائب،
  وزرار شكوى بيفتح الإيميل. لما يتحدد الإيميل الرسمي، اكتبه في مكان واحد:
  `CONTACT_EMAIL` في `index.html` (ونفس الملف في `app/src/main/assets/index.html`)،
  أو ضيف `contact.email` في `data/public-data.json`. لو الإيميل مش متحدد،
  زرار الشكوى بيحوّل على صفحة الحزب.
- التطبيق بقى من غير أي مكتبات خارجية (مفيش AndroidX)، فحجمه أصغر وبنية أبسط.

## التوقيع
مفتاح التوقيع **مش** موجود في المستودع. الـworkflow بياخده من GitHub Secrets:
`TAGAMMU_KEYSTORE_BASE64` و`TAGAMMU_KEYSTORE_PASSWORD`. احتفظ بنسخة من ملف المفتاح وكلمة السر في مكان آمن:
لو ضاعوا، مش هينفع تطلع تحديث يتثبت فوق التطبيق الموجود.

الـworkflow بيبني `assembleRelease` (بمفتاح الـrelease) وبيبعت الـAPK على Release اسمه `tagammu-apk`.
