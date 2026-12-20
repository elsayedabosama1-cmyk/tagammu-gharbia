// جرد كل عنصر تحكم ظاهر في الموقع واللوحة: بيعدّه، بيتأكد إن وراه فعل،
// وبيطلّع جدول markdown. الاستخدام:
//   python3 -m http.server 8127 --bind 127.0.0.1 &
//   node tools/ui-inventory.mjs > docs/ui-inventory.md
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';

const BASE = process.env.BASE || 'http://127.0.0.1:8127';
const DATA = JSON.parse(readFileSync(new URL('../data/public-data.json', import.meta.url), 'utf8'));
const VIEWS = ['governor', 'departments', 'centers', 'areas', 'secretariats', 'deputies', 'activity', 'council', 'media', 'youth', 'women', 'events', 'news', 'services'];

// addEventListener مش باين من الصفحة نفسها، فبنقرا المستمعين من أمر DevTools.
const COLLECT_SRC = `(() => {
  const sel = 'button, a[href], [onclick], input, textarea, select, summary, [role="button"]';
  const out = [];
  for (const el of document.querySelectorAll(sel)) {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    const visible = !!(r.width && r.height) && cs.visibility !== 'hidden' && cs.display !== 'none';
    const label = (el.innerText || el.getAttribute('aria-label') || el.getAttribute('placeholder') || el.value || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    // summary/details وحقول الإدخال ليها سلوك أصلي في المتصفح، مش محتاجة onclick
    const native = ['INPUT', 'TEXTAREA', 'SELECT', 'SUMMARY'].includes(el.tagName);
    let bound = false;
    try { bound = Object.keys(getEventListeners(el)).length > 0; } catch (e) {}
    const handler = !!(native || bound || el.getAttribute('onclick') || el.onclick || (el.tagName === 'A' && el.getAttribute('href')));
    out.push({ tag: el.tagName.toLowerCase(), id: el.id || '', cls: (typeof el.className === 'string' ? el.className : '').split(/\s+/).filter(Boolean).slice(0, 2).join('.'), label, visible, handler, disabled: !!el.disabled });
  }
  return out;
})()`;

const rows = [], dead = [];
const record = (screen, items) => {
  for (const it of items) {
    if (!it.visible) continue;
    const name = (it.label || it.id || it.cls || it.tag).trim();
    rows.push({ screen, name, tag: it.tag, handler: it.handler, disabled: it.disabled });
    if (!it.handler) dead.push(screen + ' → ' + name + ' (' + it.tag + '.' + it.cls + ')');
  }
};

async function collect(pg) {
  const cdp = await pg.context().newCDPSession(pg);
  const r = await cdp.send('Runtime.evaluate', { expression: COLLECT_SRC, includeCommandLineAPI: true, returnByValue: true });
  await cdp.detach();
  return r.result.value || [];
}
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.route('https://raw.githubusercontent.com/**', (r) => r.request().url().includes('data/public-data.json')
  ? r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(DATA) })
  : r.continue());
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(BASE + '/index.html', { waitUntil: 'load' });
await page.waitForTimeout(800);
record('الرئيسية', await collect(page));
for (const v of VIEWS) {
  await page.evaluate((v) => { goHome(); show(v); }, v);
  await page.waitForTimeout(120);
  record('شاشة ' + v, await collect(page));
}

const admin = await browser.newPage({ viewport: { width: 390, height: 844 } });
const aerr = [];
admin.on('pageerror', (e) => aerr.push(String(e)));
await admin.route('https://api.github.com/**', (route) => {
  const req = route.request();
  const p = new URL(req.url()).pathname.replace(/^\/repos\/[^/]+\/[^/]+/, '');
  const h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,PUT,POST,PATCH,OPTIONS' };
  const json = (b) => route.fulfill({ status: 200, contentType: 'application/json', headers: h, body: JSON.stringify(b) });
  if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: h, body: '' });
  if (req.method() === 'GET' && p === '') return json({ permissions: { push: true } });
  if (req.method() === 'GET' && p.startsWith('/contents/data/public-data.json')) return json({ sha: 's1', content: Buffer.from(JSON.stringify(DATA), 'utf8').toString('base64') });
  return json({ message: 'mocked' });
});
await admin.goto(BASE + '/admin.html', { waitUntil: 'load' });
record('اللوحة: تسجيل الدخول', await collect(admin));
await admin.fill('#tok', 'github_pat_inventory_only');
await admin.click('#go');
await admin.waitForSelector('#app:not([hidden])');
await admin.waitForTimeout(300);
record('اللوحة: الشريط والتبويبات', await collect(admin));
const tabs = await admin.locator('#tabs button').allInnerTexts();
for (const t of tabs) {
  await admin.locator('#tabs button', { hasText: t }).first().click();
  await admin.waitForTimeout(150);
  record('اللوحة: ' + t.trim(), await collect(admin));
}
await browser.close();

const byScreen = rows.reduce((m, r) => ((m[r.screen] ||= []).push(r), m), {});
const lines = ['# جرد عناصر التحكم', '',
  'مولّد بـ`node tools/ui-inventory.mjs` (بيحتاج سيرفر محلي على 8127).',
  '',
  '**اللي بيثبته الجدول:** كل عنصر ظاهر في الصفحة واللوحة، وعدده، وإن وراه مستمع حدث فعلي (عن طريق DevTools، فبيشوف `addEventListener` كمان) أو `href` أو سلوك أصلي زي `summary`.',
  '',
  '**اللي مش بيثبته:** إن الضغطة بتعمل الصح. ده متغطي سلوكيًا في `tests/e2e/public.spec.mjs` (كل بطاقة وزر رجوع وزر قُراءة المزيد وروابط PDF والروابط الاجتماعية) و`tests/e2e/admin.spec.mjs` (كل تبويب، إضافة/حذف/ترتيب/حفظ/رفع/خروج/انقطاع شبكة). العنصر اللي بلا مستمع هو اللي بيفشل هنا.', ''];
lines.push('| الشاشة | عدد العناصر | كلها وراها فعل؟ |', '|---|---|---|');
for (const [screen, items] of Object.entries(byScreen)) {
  const missing = items.filter((i) => !i.handler).length;
  lines.push('| ' + screen + ' | ' + items.length + ' | ' + (missing ? '❌ ' + missing + ' بلا فعل' : '✅') + ' |');
}
lines.push('', '**الإجمالي:** ' + rows.length + ' عنصر ظاهر على ' + Object.keys(byScreen).length + ' شاشة.');
if (dead.length) lines.push('', '## عناصر بلا فعل', '', ...dead.map((d) => '- ' + d));
if (errors.length || aerr.length) lines.push('', '## أخطاء صفحات', '', ...[...errors, ...aerr].map((e) => '- ' + e));
console.log(lines.join('\n'));
if (dead.length) { console.error('عناصر بلا فعل: ' + dead.length); process.exit(1); }
