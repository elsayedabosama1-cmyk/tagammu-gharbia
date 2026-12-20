// Guards the admin panel's GitHub token: it must live in sessionStorage (gone when
// the tab closes), never in localStorage, and the old localStorage copy must be
// purged on load. Run with: node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ROOT = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, ROOT), 'utf8');
const admin = read('admin.html');
const js = read('admin.js');

test('the token never touches localStorage', () => {
  const writes = js.match(/localStorage\.(setItem|getItem)\(\s*['"]adminTok['"]/g) || [];
  assert.deepEqual(writes, [], 'adminTok must never be read or written through localStorage');
  const removes = js.match(/localStorage\.removeItem\(\s*['"]adminTok['"]\s*\)/g) || [];
  assert.equal(removes.length, 1, 'the only localStorage touch left should be the one-time purge');
});

test('the token is written to sessionStorage on login', () => {
  assert.match(js, /sessionStorage\.setItem\(\s*'adminTok'/, 'login must store the token in sessionStorage');
});

test('logging out removes the token from sessionStorage', () => {
  assert.match(js, /sessionStorage\.removeItem\(\s*'adminTok'/, 'the خروج button must clear the token');
});

test('the session is restored from sessionStorage on load', () => {
  assert.match(js, /sessionStorage\.getItem\(\s*'adminTok'/, 'a reload must pick the token up from sessionStorage');
});

test('the old localStorage copy is purged on load', () => {
  assert.match(
    js,
    /localStorage\.removeItem\(\s*'adminTok'\s*\)/,
    'a token saved by an older version stays on the device until it is removed'
  );
});

test('a stored token really lands in sessionStorage, not localStorage', () => {
  // pull the login line out of admin.html and run it against fake storages
  const call = js.match(/sessionStorage\.setItem\(\s*'adminTok'\s*,\s*t\s*\)/)[0];
  const line = `try{ ${call} }catch(e){}`;
  const store = () => {
    const m = new Map();
    return {
      setItem: (k, v) => m.set(k, v),
      getItem: (k) => (m.has(k) ? m.get(k) : null),
      removeItem: (k) => m.delete(k),
      map: m,
    };
  };
  const sessionStorage = store();
  const localStorage = store();
  vm.runInNewContext(line, { sessionStorage, localStorage, t: 'github_pat_example' });
  assert.equal(sessionStorage.map.get('adminTok'), 'github_pat_example');
  assert.equal(localStorage.map.size, 0, 'the token must not reach localStorage');
});

test('the panel documents the token scope it needs', () => {
  assert.match(admin, /Only select repositories/, 'the login steps must keep the repo restriction');
  assert.match(admin, /Contents:\s*Read and write/, 'the login steps must name the permission');
  assert.match(admin, /٣٠ يوم/, 'the login steps must ask for a 30-day expiry');
  assert.match(read('README.md'), /fine-grained/, 'the README must describe the token scope');
  assert.match(read('README.md'), /sessionStorage/, 'the README must describe where the token lives');
});
