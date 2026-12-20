// Root and Android assets must stay in step: same page, same stylesheet, and no
// reference to a file that only one of them ships. The APK is deliberately lean,
// so the PWA-only files (manifest, icons, service worker) are allowed to exist
// only at the root; everything the WebView actually renders must be inside
// app/src/main/assets.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const ROOT = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, ROOT), 'utf8');
const has = (p) => existsSync(new URL(p, ROOT));

// Files a WebView never uses: it has no install prompt, no launcher icon and no
// service worker for file:// pages.
const PWA_ONLY = [/^manifest\.webmanifest$/, /^icons\//, /^sw\.js$/];

test('the two copies of the page are byte-identical', () => {
  assert.equal(read('index.html'), read('app/src/main/assets/index.html'), 'root and Android index.html drifted apart');
});

test('the two copies of the stylesheet are byte-identical', () => {
  assert.equal(read('styles/brand-redesign.css'), read('app/src/main/assets/styles/brand-redesign.css'));
});

test('every relative file the Android copy points at ships inside the APK', () => {
  const html = read('app/src/main/assets/index.html');
  const refs = new Set();
  for (const m of html.matchAll(/(?:href|src)="([^"$]+)"/g)) {
    const p = m[1];
    if (/^(https?:|data:|#|file:|javascript:)/.test(p)) continue;
    refs.add(p.replace(/^\.\//, ''));
  }
  const missing = [...refs].filter((p) => !PWA_ONLY.some((re) => re.test(p)) && !has('app/src/main/assets/' + p));
  assert.deepEqual(missing, [], 'the APK references files it does not carry: ' + missing.join(', '));
});

test('every asset the root page points at exists', () => {
  const html = read('index.html');
  const refs = new Set();
  for (const m of html.matchAll(/(?:href|src)="([^"$]+)"/g)) {
    const p = m[1];
    if (/^(https?:|data:|#|file:|javascript:)/.test(p)) continue;
    refs.add(p.replace(/^\.\//, ''));
  }
  const missing = [...refs].filter((p) => !has(p));
  assert.deepEqual(missing, [], 'the site references files that are not in the repository: ' + missing.join(', '));
});

test('the photos the page can show exist at the root, and the APK keeps its local fallbacks', () => {
  const data = JSON.parse(read('data/public-data.json'));
  const photos = new Set();
  (function walk(node, key) {
    if (Array.isArray(node)) return node.forEach((x) => walk(x, key));
    if (!node || typeof node !== 'object') return;
    for (const [k, v] of Object.entries(node)) {
      if (['photo', 'logo', 'governorPhoto', 'mediaLogo'].includes(k) && typeof v === 'string') photos.add(v);
      if (k === 'photos' && Array.isArray(v)) v.forEach((x) => typeof x === 'string' && photos.add(x));
      walk(v, k);
    }
  })(data);
  const missing = [...photos].filter((p) => !/^https?:/.test(p) && !has(p));
  assert.deepEqual(missing, [], 'a published photo is missing from the repository: ' + missing.join(', '));
  // The app fetches photos from raw.githubusercontent and keeps a few locally so
  // it still shows something offline; those fallbacks must be inside the APK.
  for (const name of ['deputy-bilal.webp', 'media-secretariat.jpg', 'women-union.jpg']) {
    assert.ok(has('app/src/main/assets/photos/' + name), name + ' is the offline fallback and must ship in the APK');
  }
});

test('the Android build points at the assets folder, not at a copy that can drift', () => {
  const gradle = read('app/build.gradle');
  assert.match(gradle, /applicationId 'org\.tagammu\.gharbia'/);
  const java = read('app/src/main/java/org/tagammu/gharbia/MainActivity.java');
  assert.match(java, /file:\/\/\/android_asset\/index\.html/, 'the app must load the bundled page');
});
