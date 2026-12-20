# تقوية المستودع — خطوات صاحب المشروع

الملف ده مرجع للحاجات اللي **مش ممكن تتعمل من الكود**، لأنها إعدادات على GitHub نفسه أو قيود في الاستضافة.
مفيش أي سر أو مفتاح مكتوب هنا — أسماء بس.

## ١. حماية فرع main

حاليًا: الفرع `main` **مش محمي** (التحقق عبر API رجع `403 Resource not accessible` للتوكن المستخدم، يعني مش مقدر أتأكد ولا أعدّل من هنا).

الخطوات (Settings ← Branches ← Add branch protection rule):

1. **Branch name pattern:** `main`
2. علّم **Require a pull request before merging**
   - Required approvals: **1** (المالك نفسه)
   - علّم **Dismiss stale pull request approvals when new commits are pushed**
3. علّم **Require status checks to pass before merging**
   - اختار من القايمة: `unit`، `e2e`، `build`
   - علّم **Require branches to be up to date before merging**
4. علّم **Do not allow bypassing the above settings** (يمنع حتى الأدمن من الالتفاف)
5. علّم **Require linear history** (اختياري — بيمنع merge commits ويخلي التاريخ أنضف)
6. علّم **Do not allow force pushes** و**Do not allow deletions**
7. Save

**ليه:** دلوقتي أي حد عنده التوكن يقدر يدفع على `main` مباشرة، والـCI بيتشغّل بعد الدفع مش قبله — يعني ممكن يوصل `main` كوميت مكسور أو غير مراجَع.

## ٢. الأسرار (Actions secrets)

الأسماء المستخدمة في `.github/workflows/build-apk.yml`:

| الاسم | ليه محتاجينه | مين بيوصله |
|---|---|---|
| `TAGAMMU_KEYSTORE_BASE64` | ملف مفتاح توقيع الـAPK (base64) | أي job في المستودع ده؛ **مش** بيتبعت لفروع حد تاني |
| `TAGAMMU_KEYSTORE_PASSWORD` | كلمة سر المفتاح | نفس الشيء |

ملاحظات:
- التوكن الافتراضي `GITHUB_TOKEN` بيتبعت تلقائيًا ومش محتاج تخزينه، وصلاحياته محددة في كل workflow (`contents: read` للفحص، `contents: write` للبناء).
- **مفيش أي مفتاح GitHub شخصي (PAT) مخزّن في المستودع ولا في الأسرار** — اللوحة بتاخده من المستخدم وقت الدخول بس وتحتفظ به في `sessionStorage` في التاب.
- لما مفتاح التوقيع يتغيّر، أي APK قديم مش هيقدر يتحدّث فوقه — لازم تحتفظ بالنسخة الحالية.

## ٣. قيود GitHub Pages على الهيدرز

الموقع منشور من GitHub Pages، والـPages **مش بيسمح بالتحكم في هيدرز الاستجابة**. اللي اتأكدت منه على الحي:

| الهيدر | الواقع على الحي | الأثر |
|---|---|---|
| `X-Frame-Options` / `frame-ancestors` | **مش موجود** | مفيش منع تأطير على مستوى السيرفر. الحماية الحالية في الكود: اللوحة بتفضّي نفسها لو اتحمّلت جوه إطار (`window.top !== window.self`) |
| `Cache-Control` | `max-age=600` من CDN | ميتا `no-store` في اللوحة **توصية للمتصفح مش أمر للسيرفر** — ممكن نسخة قديمة تفضل في كاش وسيط لمدة ١٠ دقائق |
| `Content-Security-Policy` | مش موجود كـهيدر | الـCSP مطبّق من ميتا داخل الصفحة، وده بيشتغل لكن بيبدأ بعد ما الصفحة تتحمّل جزئيًا |
| `Strict-Transport-Security` | `max-age=31556952` ✅ | HSTS موجود |

**لو الموقع اتنقل لاستضافة بتتحكم في الهيدرز** (Cloudflare Pages، Netlify، أي سيرفر)، اللي هيتحسن:
`frame-ancestors 'none'` للوحة، `Cache-Control: no-store` حقيقي لملفات اللوحة، CSP كهيدر بدل ميتا، و`X-Content-Type-Options: nosniff`.
**ده مش مقترح للنقل دلوقتي** — تسجيل للقيد وأثره بس.
