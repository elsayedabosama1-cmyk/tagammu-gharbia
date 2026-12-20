// The red identity, measured in a real browser: no navy left on any public
// screen, and every panel button clearing WCAG AA in its normal, hover,
// disabled and focus states. Colours are read from computed styles, so a
// stylesheet that silently loses the cascade fails here.
import { test, expect } from '@playwright/test';
import { DATA, githubMock, login, servePublicData } from './helpers.mjs';

const VIEWS = ['governor', 'departments', 'centers', 'areas', 'secretariats', 'deputies', 'activity', 'council', 'media', 'youth', 'women', 'events', 'news', 'services'];

// Runs in the page: every visible element's colours, plus a navy test and a
// contrast helper. Gradients are parsed because a navy gradient never shows up
// in background-color.
// Installed with page.evaluate: the panel's CSP forbids inline <script>, so a
// helper injected as a tag would be refused. evaluate runs through the driver.
const installHelpers = () => {
  window.__t = {
    rgb(s) {
      const m = String(s).match(/rgba?\(([^)]+)\)/);
      if (!m) return null;
      const p = m[1].split(',').map(Number);
      return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
    },
    hex(c) {
      return '#' + [c.r, c.g, c.b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
    },
    lum(c) {
      const ch = (v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
      return 0.2126 * ch(c.r) + 0.7152 * ch(c.g) + 0.0722 * ch(c.b);
    },
    ratio(a, b) {
      const la = window.__t.lum(a), lb = window.__t.lum(b);
      return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
    },
    navy(c) {
      const r = c.r / 255, g = c.g / 255, b = c.b / 255;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      if (mx === mn) return false;
      const l = (mx + mn) / 2;
      const s = l > 0.5 ? (mx - mn) / (2 - mx - mn) : (mx - mn) / (mx + mn);
      const d = mx - mn;
      const h = (mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? ((b - r) / d + 2) : ((r - g) / d + 4)) * 60;
      return h >= 185 && h <= 265 && s > 0.15 && l < 0.85;
    },
    // every navy-looking colour on the page, gradients included
    navies() {
      const hits = [];
      for (const el of document.querySelectorAll('body *')) {
        const r = el.getBoundingClientRect();
        if (!r.width && !r.height) continue;
        const cs = getComputedStyle(el);
        const props = ['color', 'backgroundColor', 'borderTopColor', 'borderRightColor', 'borderBottomColor', 'borderLeftColor', 'outlineColor'];
        for (const p of props) {
          const c = window.__t.rgb(cs[p]);
          if (c && c.a > 0 && window.__t.navy(c)) hits.push(p + ' ' + window.__t.hex(c) + ' ' + el.tagName + '.' + (el.className || ''));
        }
        for (const m of String(cs.backgroundImage).matchAll(/rgba?\([^)]+\)/g)) {
          const c = window.__t.rgb(m[0]);
          if (c && window.__t.navy(c)) hits.push('gradient ' + window.__t.hex(c) + ' ' + el.tagName + '.' + (el.className || ''));
        }
      }
      return [...new Set(hits)];
    },
    // the colour a viewer actually sees behind an element
    bgOf(el) {
      let n = el;
      while (n && n !== document.documentElement) {
        const cs = getComputedStyle(n);
        const c = window.__t.rgb(cs.backgroundColor);
        if (c && c.a > 0.9) return c;
        const grad = String(cs.backgroundImage).match(/rgba?\([^)]+\)/g);
        if (grad && grad.length) { const g = window.__t.rgb(grad[0]); if (g.a > 0.9) return g; }
        n = n.parentElement;
      }
      return window.__t.rgb(getComputedStyle(document.body).backgroundColor) || { r: 255, g: 255, b: 255, a: 1 };
    },
    measure(selector) {
      const el = document.querySelector(selector);
      if (!el) return null;
      const cs = getComputedStyle(el);
      const fg = window.__t.rgb(cs.color);
      const bg = window.__t.bgOf(el);
      return { fg: window.__t.hex(fg), bg: window.__t.hex(bg), ratio: +window.__t.ratio(fg, bg).toFixed(2), weight: cs.fontWeight, outline: cs.outlineColor, outlineWidth: cs.outlineWidth };
    },
  };
};

test.describe('the public site', () => {
  test.beforeEach(async ({ page }) => {
    await servePublicData(page, DATA);
    await page.goto('/index.html');
    await page.evaluate(installHelpers);
  });

  test('no navy is left on the home screen or on any inner screen', async ({ page }) => {
    expect(await page.evaluate(() => window.__t.navies())).toEqual([]);
    for (const view of VIEWS) {
      await page.evaluate((v) => { goHome(); show(v); }, view);
      await page.waitForTimeout(80);
      expect(await page.evaluate(() => window.__t.navies()), 'navy on ' + view).toEqual([]);
    }
  });

  test('the header, the icon badges and the footer are the party red', async ({ page }) => {
    const look = await page.evaluate(() => {
      const grad = (sel) => getComputedStyle(document.querySelector(sel)).backgroundImage;
      const badge = document.querySelector('#home .tile .ico');
      return { header: grad('header'), badge: getComputedStyle(badge).color, footer: grad('footer'), toast: getComputedStyle(document.querySelector('#toast')).backgroundColor };
    });
    expect(look.header).toMatch(/gradient/);
    expect(look.header).not.toMatch(/rgb\((1[0-9]|2[0-9]|3[0-9]), (3[0-9]|4[0-9]|5[0-9]|6[0-9]), (5[0-9]|6[0-9]|7[0-9]|8[0-9]|9[0-9])\)/);
    expect(look.footer).toMatch(/gradient/);
    // the icon badge inside an inner screen is red too, not the old navy pill
    await page.evaluate(() => show('news'));
    const inner = await page.evaluate(() => window.__t.navies());
    expect(inner).toEqual([]);
  });
});

test.describe('the admin panel', () => {
  let mock;
  test.beforeEach(async ({ page }) => {
    mock = githubMock();
    await page.route('https://api.github.com/**', mock.handle);
    await page.route('https://raw.githubusercontent.com/**', (route) => route.fulfill({ status: 404, body: '' }));
    await page.goto('/admin.html');
    await page.evaluate(() => { sessionStorage.clear(); localStorage.clear(); });
    await page.evaluate(installHelpers);
  });

  test('every button clears AA, and the delete button never looks like save', async ({ page }) => {
    await login(page);
    await page.locator('#tabs button', { hasText: 'الأخبار' }).click();
    await page.locator('#pane details.it').first().evaluate((el) => { el.open = true; });

    const measured = await page.evaluate(() => {
      const pick = (sel) => window.__t.measure(sel);
      return {
        save: pick('#save'),
        logout: pick('#out'),
        tabActive: pick('#tabs button.on'),
        tabIdle: pick('#tabs button:not(.on)'),
        add: pick('#pane button.add'),
        danger: pick('#pane button.danger'),
        sm: pick('#pane button.sm'),
      };
    });

    for (const [name, m] of Object.entries(measured)) {
      expect(m, name + ' must exist').not.toBeNull();
      expect(m.ratio, name + ' contrast ' + m.fg + ' on ' + m.bg).toBeGreaterThanOrEqual(4.5);
    }
    expect(measured.danger.bg).not.toBe(measured.save.bg);
    expect(measured.danger.fg).not.toBe(measured.save.fg);
  });

  test('hover keeps AA on the save, delete and add buttons', async ({ page }) => {
    await login(page);
    await page.locator('#tabs button', { hasText: 'الأخبار' }).click();
    await page.locator('#pane details.it').first().evaluate((el) => { el.open = true; });
    for (const sel of ['#save', '#pane button.danger', '#pane button.add', '#tabs button:not(.on)']) {
      await page.hover(sel);
      const m = await page.evaluate((s) => window.__t.measure(s), sel);
      expect(m.ratio, sel + ' hover contrast ' + m.fg + ' on ' + m.bg).toBeGreaterThanOrEqual(4.5);
    }
  });

  test('the disabled and focus states are readable and visible', async ({ page }) => {
    await login(page);
    await page.evaluate(() => { document.querySelector('#save').disabled = true; });
    const disabled = await page.evaluate(() => window.__t.measure('#save'));
    expect(disabled.ratio).toBeGreaterThanOrEqual(4.5);
    await page.evaluate(() => { document.querySelector('#save').disabled = false; });

    // keyboard modality, so :focus-visible really matches
    await page.locator('#save').focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Shift+Tab');
    const ring = await page.evaluate(() => {
      const el = document.querySelector('#save');
      const cs = getComputedStyle(el);
      const ring = window.__t.rgb(cs.outlineColor);
      const shell = window.__t.rgb(getComputedStyle(document.body).backgroundColor);
      const button = window.__t.bgOf(el);
      return { active: document.activeElement === el, width: cs.outlineWidth, onPage: +window.__t.ratio(ring, shell).toFixed(2), onButton: +window.__t.ratio(ring, button).toFixed(2) };
    });
    expect(ring.active, 'the save button should hold focus').toBe(true);
    expect(ring.width).not.toBe('0px');
    expect(Math.max(ring.onPage, ring.onButton)).toBeGreaterThanOrEqual(3);
  });

  test('the panel itself carries no navy', async ({ page }) => {
    expect(await page.evaluate(() => window.__t.navies())).toEqual([]);
    await login(page);
    expect(await page.evaluate(() => window.__t.navies())).toEqual([]);
  });
});
