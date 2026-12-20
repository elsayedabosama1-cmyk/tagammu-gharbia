// The admin panel reads a picked image through a blob: URL before uploading it,
// so its CSP must allow blob: images. Without that, every photo upload dies with
// "تعذّر قراءة الصورة" before a single request reaches GitHub.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const admin = readFileSync(new URL('../admin.html', import.meta.url), 'utf8');
const js = readFileSync(new URL('../admin.js', import.meta.url), 'utf8');
const csp = (admin.match(/http-equiv="Content-Security-Policy" content="([^"]*)"/) || [])[1] || '';
const directive = (name) =>
  csp.split(';').map((s) => s.trim()).find((s) => s === name || s.startsWith(name + ' ')) || '';

test('the uploader still reads the picked file through a blob URL', () => {
  assert.match(js, /URL\.createObjectURL\(/, 'resize() must read the file through a blob: URL');
});

test('the CSP allows blob: images', () => {
  assert.match(directive('img-src'), /\bblob:/, 'img-src must allow blob: or every photo upload fails');
});

test('allowing blob: did not loosen scripts, objects or connections', () => {
  assert.match(directive('script-src'), /'self'/);
  assert.match(directive('object-src'), /'none'/);
  assert.match(directive('default-src'), /'self'/);
  assert.match(directive('connect-src'), /api\.github\.com/);
  assert.doesNotMatch(directive('connect-src'), /\*/);
});

test('no inline script is left in the page, so script-src can stay strict', () => {
  assert.doesNotMatch(admin, /<script(?![^>]*\bsrc=)[^>]*>/i, 'an inline <script> would force unsafe-inline back');
  assert.match(admin, /<script src="admin\.js"/, 'the panel script must load from admin.js');
  assert.doesNotMatch(csp, /script-src[^;]*unsafe-inline/, 'script-src must not allow inline code');
});

test('the panel is not cacheable and refuses to run inside a frame', () => {
  const js = readFileSync(new URL('../admin.js', import.meta.url), 'utf8');
  assert.match(admin, /http-equiv="Cache-Control" content="no-store"/, 'the panel must ask not to be cached');
  assert.match(js, /window\.top !== window\.self/, 'the panel must refuse to run framed');
});

test('the panel warns that every upload is public, and locks itself when idle', () => {
  assert.match(admin, /id="pubwarn"/, 'the panel must carry a visible warning that uploads are public');
  assert.match(admin, /مستودع الموقع العام/, 'the warning must say the content lands in a public repository');
  assert.match(js, /IDLE_MS\s*=\s*15\s*\*\s*60\s*\*\s*1000/, 'an idle session must expire');
  assert.match(js, /function lockPanel/, 'expiry must clear the token and go back to the login screen');
  assert.match(js, /r\.status===401\|\|r\.status===403/, 'a rejected token must lock the panel, not keep it open');
});
