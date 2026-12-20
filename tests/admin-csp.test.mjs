// The admin panel reads a picked image through a blob: URL before uploading it,
// so its CSP must allow blob: images. Without that, every photo upload dies with
// "تعذّر قراءة الصورة" before a single request reaches GitHub.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const admin = readFileSync(new URL('../admin.html', import.meta.url), 'utf8');
const csp = (admin.match(/http-equiv="Content-Security-Policy" content="([^"]*)"/) || [])[1] || '';
const directive = (name) =>
  csp.split(';').map((s) => s.trim()).find((s) => s === name || s.startsWith(name + ' ')) || '';

test('the uploader still reads the picked file through a blob URL', () => {
  assert.match(admin, /URL\.createObjectURL\(/, 'resize() must read the file through a blob: URL');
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
