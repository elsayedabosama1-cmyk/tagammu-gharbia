// الحالات اللي مابتظهرش في الاستخدام العادي: حد سرعة من GitHub، فشل الخادم،
// شاشة صغيرة جدًا، ونصوص الأخطاء نفسها. كلها بتحصل فعلًا للمشغّل، فبتتجرّب.
import { test, expect } from '@playwright/test';
import { DATA, githubMock, login, servePublicData } from './helpers.mjs';

const VIEWS = ['governor', 'departments', 'centers', 'areas', 'secretariats', 'deputies', 'activity', 'council', 'media', 'youth', 'women', 'events', 'news', 'services'];

test.describe('the public page on a small screen', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  test('nothing scrolls sideways, on the home screen or any inner screen', async ({ page }) => {
    await servePublicData(page, DATA);
    await page.goto('/index.html');
    const overflow = () => page.evaluate(() => {
      const w = document.documentElement.clientWidth;
      const wide = [...document.querySelectorAll('body *')]
        .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && (r.right > w + 1 || r.left < -1); })
        .map((el) => el.tagName + '.' + (typeof el.className === 'string' ? el.className.split(/\s+/)[0] : ''));
      return { scrollWidth: document.documentElement.scrollWidth, width: w, wide: [...new Set(wide)].slice(0, 5) };
    });
    const home = await overflow();
    expect(home.scrollWidth, 'the home screen scrolls sideways: ' + home.wide.join(', ')).toBeLessThanOrEqual(home.width + 1);
    for (const v of VIEWS) {
      await page.evaluate((v) => { goHome(); show(v); }, v);
      await page.waitForTimeout(80);
      const o = await overflow();
      expect(o.scrollWidth, 'screen ' + v + ' scrolls sideways: ' + o.wide.join(', ')).toBeLessThanOrEqual(o.width + 1);
    }
  });
});

test.describe('the panel under GitHub pressure', () => {
  let mock;
  test.beforeEach(async ({ page }) => {
    mock = githubMock();
    await page.route('https://raw.githubusercontent.com/**', (r) => r.fulfill({ status: 404, body: '' }));
    await page.goto('/admin.html');
    await page.evaluate(() => { sessionStorage.clear(); localStorage.clear(); });
  });

  test('a rate limit is waited out, then the panel carries on', async ({ page }) => {
    let limited = 0;
    await page.route('https://api.github.com/**', async (route) => {
      const req = route.request();
      const p = new URL(req.url()).pathname.replace(/^\/repos\/[^/]+\/[^/]+/, '');
      if (req.method() === 'GET' && p.startsWith('/contents/data/public-data.json') && limited === 0) {
        limited++;
        return route.fulfill({
          status: 429,
          contentType: 'application/json',
          headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'retry-after': '1' },
          body: JSON.stringify({ message: 'API rate limit exceeded' }),
        });
      }
      return mock.handle(route);
    });
    await login(page);
    await expect(page.locator('#tabs button')).toHaveCount(14);
    expect(limited, 'the rate limit must have been hit once').toBe(1);
  });

  test('a server error is reported and never looks like a save', async ({ page }) => {
    await page.route('https://api.github.com/**', (route) => {
      const req = route.request();
      const p = new URL(req.url()).pathname.replace(/^\/repos\/[^/]+\/[^/]+/, '');
      if (req.method() === 'PUT' && p.startsWith('/contents/data/public-data.json')) {
        return route.fulfill({ status: 500, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ message: 'Server Error' }) });
      }
      return mock.handle(route);
    });
    await login(page);
    let alerted = '';
    page.on('dialog', async (d) => { alerted = d.message(); await d.accept(); });
    await page.locator('#pane input[type=text]').first().fill('عنوان مع فشل خادم');
    await page.click('#save');
    await expect.poll(() => alerted).toContain('تعذّر التنفيذ');
    await expect(page.locator('#toast')).not.toContainText('تم الحفظ');
    await expect(page.locator('#st')).toHaveText('تغييرات غير محفوظة');
  });

  test('a rejected token locks the panel instead of leaving it open', async ({ page }) => {
    await page.route('https://api.github.com/**', (route) => {
      const req = route.request();
      const p = new URL(req.url()).pathname.replace(/^\/repos\/[^/]+\/[^/]+/, '');
      if (req.method() === 'GET' && p === '') return mock.handle(route);
      return route.fulfill({ status: 401, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ message: 'Bad credentials' }) });
    });
    await page.fill('#tok', 'github_pat_revoked');
    await page.click('#go');
    await expect(page.locator('#lerr')).not.toBeEmpty();
    await expect(page.locator('#app')).toBeHidden();
    expect(await page.evaluate(() => sessionStorage.getItem('adminTok'))).toBeNull();
  });

  test('the error text and the public-upload warning clear AA against their background', async ({ page }) => {
    await page.route('https://api.github.com/**', mock.handle);
    await login(page);
    const measure = await page.evaluate(() => {
      // الشفافية لازم تتفلتر، وإلا الخلفية «الشافة» بتتحسب أسود والنسبة تطلع غلط
      const rgb = (s) => { const m = String(s).match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(',').map(Number); if (p.length > 3 && p[3] === 0) return null; return { r: p[0], g: p[1], b: p[2] }; };
      const lum = (c) => { const ch = (v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); }; return 0.2126 * ch(c.r) + 0.7152 * ch(c.g) + 0.0722 * ch(c.b); };
      const ratio = (a, b) => { const la = lum(a), lb = lum(b); return +(((Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)).toFixed(2)); };
      const bg = (el) => { let n = el; while (n) { const c = rgb(getComputedStyle(n).backgroundColor); if (c) return c; n = n.parentElement; } return { r: 255, g: 255, b: 255 }; };
      const err = document.querySelector('#lerr');
      const warn = document.querySelector('#pubwarn');
      return {
        error: ratio(rgb(getComputedStyle(err).color), bg(err)),
        warning: ratio(rgb(getComputedStyle(warn).color), bg(warn)),
      };
    });
    expect(measure.error, 'error text').toBeGreaterThanOrEqual(4.5);
    expect(measure.warning, 'public-upload warning').toBeGreaterThanOrEqual(4.5);
  });
});
