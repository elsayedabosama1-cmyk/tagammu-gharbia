// The admin panel, driven against a fake GitHub API. No real token, no real repo.
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DATA, FAKE_TOKEN, TINY_JPEG, githubMock, login } from './helpers.mjs';

let mock;
test.beforeEach(async ({ page }) => {
  mock = githubMock();
  await page.route('https://api.github.com/**', mock.handle);
  await page.route('https://raw.githubusercontent.com/**', (route) => route.fulfill({ status: 404, body: '' }));
  await page.goto('/admin.html');
  await page.evaluate(() => { sessionStorage.clear(); localStorage.clear(); });
});

test('an empty, a rejected and a read-only token each get their own message', async ({ page }) => {
  await page.click('#go');
  await expect(page.locator('#lerr')).toContainText('اكتب المفتاح');

  mock.state.mode = '401';
  await page.fill('#tok', 'github_pat_wrong');
  await page.click('#go');
  await expect(page.locator('#lerr')).toContainText('غير صحيح');
  expect(await page.evaluate(() => sessionStorage.getItem('adminTok'))).toBeNull();

  mock.state.mode = 'nopush';
  await page.fill('#tok', 'github_pat_readonly');
  await page.click('#go');
  await expect(page.locator('#lerr')).toContainText('صلاحية الكتابة');
});

test('a good token opens every tab, and the token never leaves sessionStorage', async ({ page }) => {
  await login(page);
  const tabs = page.locator('#tabs button');
  await expect(tabs).toHaveCount(14);
  const count = await tabs.count();
  for (let i = 0; i < count; i++) {
    await tabs.nth(i).click();
    await expect(page.locator('#pane')).not.toBeEmpty();
  }
  expect(await page.evaluate(() => sessionStorage.getItem('adminTok'))).toBe(FAKE_TOKEN);
  expect(await page.evaluate(() => localStorage.getItem('adminTok'))).toBeNull();
  await expect(page.locator('#pubwarn')).toContainText('مستودع الموقع العام');
});

test('adding, reordering and deleting an item works and asks before deleting', async ({ page }) => {
  await login(page);
  await page.locator('#tabs button', { hasText: 'الأخبار' }).click();
  const items = page.locator('#pane details.it');
  const before = await items.count();
  await page.locator('#pane button.add').first().click();
  await expect(items).toHaveCount(before + 1);

  await page.locator('#pane details.it').first().evaluate((el) => { el.open = true; });
  await page.locator('#pane details.it').first().locator('input[type=text]').first().fill('عنوان الترتيب');
  await page.locator('#pane details.it').first().locator('.ops button').nth(1).click();
  await expect(page.locator('#pane details.it > summary').nth(1)).toHaveText('عنوان الترتيب');

  await page.locator('#pane details.it').first().evaluate((el) => { el.open = true; });
  page.once('dialog', (d) => d.dismiss());
  await page.locator('#pane details.it').first().locator('.ops button').nth(2).click();
  await expect(items).toHaveCount(before + 1);
  page.once('dialog', (d) => d.accept());
  await page.locator('#pane details.it').first().evaluate((el) => { el.open = true; });
  await page.locator('#pane details.it').first().locator('.ops button').nth(2).click();
  await expect(items).toHaveCount(before);
});

test('saving publishes a new version, and a clean panel says there is nothing to save', async ({ page }) => {
  await login(page);
  await page.locator('#pane input[type=text]').first().fill('عنوان جديد');
  await expect(page.locator('#st')).toHaveText('تغييرات غير محفوظة');
  await page.click('#save');
  await expect(page.locator('#toast')).toContainText('تم الحفظ');
  await expect(page.locator('#st')).toHaveText('محفوظ');
  expect(mock.state.puts).toHaveLength(1);
  expect(mock.state.puts[0].version).toBe(DATA.version + 1);
  await page.click('#save');
  await expect(page.locator('#toast')).toContainText('لا توجد تغييرات');
});

test('a concurrent edit is not overwritten silently: the panel asks per section', async ({ page }) => {
  await login(page);
  mock.state.conflictOnce = true;
  await page.locator('#pane input[type=text]').first().fill('تعديلي أنا');
  await page.click('#save');

  const box = page.locator('#cfbox');
  await expect(box).toBeVisible();
  await expect(box).toContainText('تعارض');
  expect(mock.state.puts).toHaveLength(0);

  await page.click('#save');
  await expect(box).toBeVisible();

  await box.locator('button', { hasText: 'نسخة السيرفر' }).first().click();
  await expect.poll(() => mock.state.puts.length).toBe(1);
  expect(mock.state.puts[0].texts.footer).toBe('نص اتعدل من مكان تاني');
});

test('a photo upload reaches GitHub and shows a preview', async ({ page }, testInfo) => {
  await login(page);
  await page.locator('#tabs button', { hasText: 'الأقسام' }).click();
  await page.locator('#pane details.it > summary').first().click();
  const input = page.locator('#pane input[type=file][accept="image/*"]:not([multiple])').first();
  await expect(input).toBeVisible();
  await input.setInputFiles({ name: 'pixel.jpg', mimeType: 'image/jpeg', buffer: TINY_JPEG });
  await expect.poll(() => (mock.state.uploads || []).length).toBe(1);
  expect(mock.state.uploads[0]).toMatch(/^\/contents\/photos\/[0-9a-f]{8,}\.jpg$/);
  await expect(page.locator('#pane img.th').first()).toBeVisible();
  await expect(page.locator('#st')).toHaveText('تغييرات غير محفوظة');
  await page.screenshot({ path: testInfo.outputPath('admin-upload.png') });
});

test('a batch of photos is committed once, on a checked ref', async ({ page }) => {
  await login(page);
  await page.locator('#tabs button', { hasText: 'الأقسام' }).click();
  await page.locator('#pane details.it > summary').first().click();
  const multi = page.locator('#pane input[type=file][multiple]').first();
  await multi.setInputFiles([
    { name: 'a.jpg', mimeType: 'image/jpeg', buffer: TINY_JPEG },
    { name: 'b.jpg', mimeType: 'image/jpeg', buffer: TINY_JPEG },
  ]);
  await expect.poll(() => mock.state.calls.filter((c) => c === 'POST /git/blobs').length).toBe(2);
  // الـref بيتحدّث بعد الـcommit، فبنستنى الحدث نفسه بدل ما نقراه بدري.
  await expect.poll(() => mock.state.calls.filter((c) => c === 'PATCH /git/ref/heads/main').length).toBe(1);
  await page.waitForTimeout(300);
  expect(mock.state.calls.filter((c) => c === 'PATCH /git/ref/heads/main'), 'the batch must be committed once, not twice').toHaveLength(1);
});

test('a PDF over 20 MB is refused before it is uploaded', async ({ page }) => {
  await login(page);
  await page.locator('#tabs button', { hasText: 'الأقسام' }).click();
  await page.locator('#pane details.it > summary').first().click();
  const input = page.locator('#pane input[type=file][accept*="pdf"]').first();
  const big = path.join(os.tmpdir(), 'too-big.pdf');
  fs.writeFileSync(big, Buffer.alloc(21 * 1024 * 1024, 0x20));
  const dialogs = [];
  page.on('dialog', (d) => { dialogs.push(d.message()); d.accept(); });
  await input.setInputFiles(big);
  await expect.poll(() => dialogs.join(' ')).toContain('20');
  expect((mock.state.uploads || []).filter((u) => u.startsWith('/contents/files/'))).toHaveLength(0);
});

test('logout clears the token, and a reload picks a live session back up', async ({ page }) => {
  await login(page);
  page.once('dialog', (d) => d.accept());
  await page.click('#out');
  await expect(page.locator('#login')).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem('adminTok'))).toBeNull();

  await login(page);
  await page.reload();
  await expect(page.locator('#app')).toBeVisible();
});

test('an idle panel locks itself', async ({ page }) => {
  await page.clock.install();
  await login(page);
  await page.clock.fastForward(16 * 60 * 1000);
  await expect(page.locator('#login')).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem('adminTok'))).toBeNull();
});


test('an html file cannot be uploaded into the public repository', async ({ page }) => {
  await login(page);
  await page.locator('#tabs button', { hasText: 'الأقسام' }).click();
  await page.locator('#pane details.it').first().evaluate((el) => { el.open = true; });
  const input = page.locator('#pane input[type=file][accept*="pdf"]').first();
  const dialogs = [];
  page.on('dialog', (d) => { dialogs.push(d.message()); d.accept(); });
  await input.setInputFiles({ name: 'evil.html', mimeType: 'text/html', buffer: Buffer.from('<script>alert(1)</script>') });
  await expect.poll(() => dialogs.join(' ')).toContain('غير مسموح');
  expect((mock.state.uploads || []).filter((u) => u.startsWith('/contents/files/'))).toHaveLength(0);
});

test('a file whose content does not match its extension is refused', async ({ page }) => {
  await login(page);
  await page.locator('#tabs button', { hasText: 'الأقسام' }).click();
  await page.locator('#pane details.it').first().evaluate((el) => { el.open = true; });
  const input = page.locator('#pane input[type=file][accept*="pdf"]').first();
  const dialogs = [];
  page.on('dialog', (d) => { dialogs.push(d.message()); d.accept(); });
  await input.setInputFiles({ name: 'not-really.pdf', mimeType: 'application/pdf', buffer: Buffer.from('this is plain text, not a pdf') });
  await expect.poll(() => dialogs.join(' ')).toContain('مش مطابق');
  expect((mock.state.uploads || []).filter((u) => u.startsWith('/contents/files/'))).toHaveLength(0);
});

test('a dropped connection during save never claims success, and asks before retrying', async ({ page }) => {
  await login(page);
  await page.locator('#pane input[type=text]').first().fill('عنوان بعد انقطاع');
  let puts = 0;
  await page.route('https://api.github.com/**', (route) => {
    const req = route.request();
    if (req.method() === 'PUT') { puts++; return route.abort('connectionfailed'); }
    return mock.handle(route);
  });
  await page.click('#save');
  await expect(page.locator('#retry')).toBeVisible();
  await expect(page.locator('#retrymsg')).toContainText('ما وصلش للسيرفر');
  await expect(page.locator('#toast')).not.toContainText('تم الحفظ');
  expect(puts, 'a write must be attempted once, never retried automatically').toBe(1);

  await page.unroute('https://api.github.com/**');
  await page.route('https://api.github.com/**', mock.handle);
  await page.click('#retrygo');
  await expect(page.locator('#toast')).toContainText('تم الحفظ');
  await expect(page.locator('#retry')).toBeHidden();
  expect(mock.state.puts).toHaveLength(1);
});
