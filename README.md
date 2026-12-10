# تطبيق التجمع – الغربية

- **الموقع (PWA):** https://elsayedabosama1-cmyk.github.io/tagammu-gharbia/
- **لوحة الإدارة:** https://elsayedabosama1-cmyk.github.io/tagammu-gharbia/admin.html
- **تطبيق أندرويد:** من Releases ← `tagammu-apk` ← `tagammu-gharbia.apk`

البيانات في `data/public-data.json` والصور في `photos/`، ولوحة الإدارة بتكتب فيهم مباشرة.

## التوقيع
مفتاح التوقيع **مش** موجود في المستودع. الـworkflow بياخده من GitHub Secrets:
`TAGAMMU_KEYSTORE_BASE64` و`TAGAMMU_KEYSTORE_PASSWORD`. احتفظ بنسخة من ملف المفتاح وكلمة السر في مكان آمن:
لو ضاعوا، مش هينفع تطلع تحديث يتثبت فوق التطبيق الموجود.
