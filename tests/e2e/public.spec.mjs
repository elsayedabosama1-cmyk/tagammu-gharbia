// Every visible control on the public page, clicked in a real browser.
import { test, expect } from '@playwright/test';
import { DATA, clone, servePublicData } from './helpers.mjs';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.__opened = [];
    window.open = (url) => { window.__opened.push(String(url)); return null; };
  });
  await servePublicData(page);
});

const tiles = () => [...DATA.homeFolders].length + 14;

test('the home screen lists every tile and every one opens a real screen', async ({ page }) => {
  await page.goto('/index.html');
  const items = page.locator('#home .tile');
  await expect(items).toHaveCount(tiles());
  const count = await items.count();
  for (let i = 0; i < count; i++) {
    await items.nth(i).click();
    const body = page.locator('#detailBody');
    await expect(body).toBeVisible();
    await expect(body.locator('h3').first()).not.toBeEmpty();
    expect((await body.innerText()).trim().length).toBeGreaterThan(5);
    await page.locator('#detail > button.back').click();
    await expect(page.locator('#home')).toBeVisible();
  }
});

test('a folder opens, its back button returns, and «اقرأ المزيد» toggles', async ({ page }) => {
  await page.goto('/index.html');
  await page.locator('#home .tile', { hasText: 'أمانة الإعلام' }).click();
  const folder = page.locator('#detailBody .tile').first();
  await folder.click();
  await expect(page.locator('#detailBody h3').first()).not.toBeEmpty();
  await page.locator('#detailBody button.back').first().click();
  await expect(page.locator('#detailBody')).toContainText('أمانة الإعلام');

  await page.locator('#detail > button.back').click();
  await page.locator('#home .tile', { hasText: 'نشاط النائب' }).click();
  const more = page.locator('#detailBody button.more').first();
  await expect(more).toHaveText('اقرأ المزيد');
  await more.click();
  await expect(more).toHaveText('عرض أقل');
});

test('post links and PDF buttons open the exact URL in the data', async ({ page }) => {
  await page.goto('/index.html');
  await page.locator('#home .tile', { hasText: 'الأخبار' }).click();
  const link = page.locator('#detailBody button.fb[data-u]').first();
  const expected = await link.getAttribute('data-u');
  await link.click();
  expect(await page.evaluate(() => window.__opened)).toEqual([expected]);

  await page.locator('#detail > button.back').click();
  await page.locator('#home .tile').filter({ hasText: 'اللائحة' }).first().click();
  const pdf = page.locator('#detailBody button.pdfb').first();
  await expect(pdf).toBeVisible();
  const path = await pdf.getAttribute('data-p');
  await pdf.click();
  expect((await page.evaluate(() => window.__opened)).pop()).toContain(path);
});

test('the header opens the party and deputy pages', async ({ page }) => {
  await page.goto('/index.html');
  await page.locator('header .soc button.fb').first().click();
  expect(await page.evaluate(() => window.__opened)).toEqual([DATA.links.party.canonical]);
  await page.locator('header .soc button.fb').nth(1).click();
  expect(await page.evaluate(() => window.__opened)).toEqual([DATA.links.party.canonical, DATA.links.deputy.canonical]);
});

test('a javascript: link in the data is refused instead of run', async ({ page }) => {
  const hostile = clone(DATA);
  hostile.social = { party: 'javascript:window.__pwned=1', deputy: 'javascript:window.__pwned=1' };
  hostile.links = { party: { status: 'unverified', canonical: 'javascript:window.__pwned=1' }, deputy: { status: 'unverified', canonical: 'javascript:window.__pwned=1' }, official: { url: 'javascript:window.__pwned=1' } };
  await page.unroute('https://raw.githubusercontent.com/**');
  await servePublicData(page, hostile);
  await page.goto('/index.html');
  await page.locator('header .soc button.fb').first().click();
  expect(await page.evaluate(() => window.__opened)).toEqual([]);
  expect(await page.evaluate(() => window.__pwned)).toBeUndefined();
  await expect(page.locator('#toast')).toContainText('غير صالح');
});

test('data values cannot become markup', async ({ page }) => {
  const hostile = clone(DATA);
  hostile.departments[0].name = '<img src=x onerror="window.__pwned=1">';
  hostile.departments[0].leader = '<img src=y onerror="window.__pwned=1">';
  hostile.secretariats[0].leader = '<img src=z onerror="window.__pwned=1">';
  hostile.centers[0].notes = '<img src=n onerror="window.__pwned=1">';
  await page.unroute('https://raw.githubusercontent.com/**');
  await servePublicData(page, hostile);
  await page.goto('/index.html');
  for (const name of ['الأقسام', 'الأمانات', 'المراكز']) {
    await page.locator('#home .tile').filter({ hasText: name }).first().click();
    await expect(page.locator('#detailBody')).toBeVisible();
    await page.locator('#detail > button.back').click();
  }
  expect(await page.evaluate(() => window.__pwned)).toBeUndefined();
  expect(await page.locator('img[src="x"], img[src="y"], img[src="z"], img[src="n"], img[src="t"]').count()).toBe(0);
});

test('dismissing the install bar is remembered', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => {
    const e = new Event('beforeinstallprompt');
    e.prompt = () => {};
    e.userChoice = Promise.resolve({ outcome: 'dismissed' });
    window.dispatchEvent(e);
  });
  await page.click('#installX');
  await expect(page.locator('#installBar')).toBeHidden();
  await page.reload();
  await page.evaluate(() => {
    const e = new Event('beforeinstallprompt');
    e.prompt = () => {};
    e.userChoice = Promise.resolve({ outcome: 'accepted' });
    window.dispatchEvent(e);
  });
  await expect(page.locator('#installBar')).toBeHidden();
});

test('the app still opens with no network after the first visit', async ({ page, context }) => {
  await page.goto('/index.html');
  await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.ready.then(() => true));
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#home .tile').first()).toBeVisible();
  await context.setOffline(false);
});


test('the contact panel offers the party page, the deputy page and the official site', async ({ page }) => {
  await page.goto('/index.html');
  await page.locator('#home .tile').filter({ hasText: 'خدمة المواطنين' }).first().click();
  const buttons = page.locator('#detailBody .cbtn');
  await expect(buttons).toHaveCount(3);
  await expect(buttons.nth(2)).toContainText('الموقع الرسمي');
  await buttons.nth(2).click();
  expect(await page.evaluate(() => window.__opened)).toEqual([DATA.links.official.url]);
});

test('every contact row draws a real icon, and the rows do not share one', async ({ page }) => {
  await page.goto('/index.html');
  await page.locator('#home .tile').filter({ hasText: 'خدمة المواطنين' }).first().click();
  const icons = await page.$$eval('#detailBody .cbtn .cic svg', (svgs) => svgs.map((s) => ({ drawn: s.children.length, markup: s.innerHTML.trim() })));
  expect(icons).toHaveLength(3);
  for (const icon of icons) {
    expect(icon.drawn).toBeGreaterThan(0);
    expect(icon.markup.length).toBeGreaterThan(10);
  }
  expect(new Set(icons.map((i) => i.markup)).size).toBe(3);
});

test('the footer shows which data version the visitor is looking at', async ({ page }) => {
  await page.goto('/index.html');
  await expect(page.locator('#verNum')).toHaveText(String(DATA.version));
  await expect(page.locator('#verDate')).toHaveText(DATA.updated);
});


test('when the page is embeddable the iframe shows and the fallback still opens the page', async ({ page }) => {
  const withEmbed = clone(DATA);
  withEmbed.socialEmbed = { party: 'https://www.facebook.com/TPOfM', deputy: 'https://www.facebook.com/mpabelal' };
  await page.unroute('https://raw.githubusercontent.com/**');
  await servePublicData(page, withEmbed);
  const cspViolations = [];
  page.on('console', (m) => { if (/Content Security Policy/i.test(m.text())) cspViolations.push(m.text()); });
  await page.goto('/index.html');
  await page.locator('header .soc button.fb').first().click();
  await expect(page.locator('#detailBody iframe')).toBeVisible();
  expect(cspViolations.filter((v) => /frame-src|default-src/.test(v))).toEqual([]);
  const fallback = page.locator('#detailBody button.back', { hasText: 'افتح على فيسبوك' });
  await expect(fallback).toBeVisible();
  await fallback.click();
  expect(await page.evaluate(() => window.__opened)).toEqual([DATA.links.party.canonical]);
});


test('the 50-year banner keeps its real logo image and its height', async ({ page }) => {
  await page.goto('/index.html');
  const banner = page.locator('.hbanner');
  await expect(banner).toBeVisible();
  const info = await banner.evaluate((el) => {
    const cs = getComputedStyle(el);
    const match = cs.backgroundImage.match(/url\(["']?([^"')]+)["']?\)/);
    return {
      image: cs.backgroundImage,
      url: match ? match[1] : '',
      height: Math.round(el.getBoundingClientRect().height),
      before: getComputedStyle(el, '::before').content,
      after: getComputedStyle(el, '::after').content,
    };
  });
  expect(info.url).toContain('hdr.jpg');
  expect(info.height).toBeGreaterThanOrEqual(150);
  expect([`none`, `normal`, `""`]).toContain(info.before);
  expect([`none`, `normal`, `""`]).toContain(info.after);
  const naturalWidth = await page.evaluate((u) => new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img.naturalWidth);
    img.onerror = () => resolve(0);
    img.src = u;
  }), info.url);
  expect(naturalWidth).toBeGreaterThan(0);
});
