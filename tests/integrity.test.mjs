// Guards the rules that are easy to break silently: data that points at missing
// files, links that are not https, workflows pinned to moving tags, an Android
// wrapper that got loose again, and a service worker that caches the panel.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const ROOT = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, ROOT), 'utf8');
const data = JSON.parse(read('data/public-data.json'));

const refs = new Set();
(function walk(node) {
  if (Array.isArray(node)) return node.forEach(walk);
  if (!node || typeof node !== 'object') return;
  for (const [k, v] of Object.entries(node)) {
    if (['photo', 'pdf', 'logo', 'governorPhoto', 'mediaLogo'].includes(k)) {
      if (typeof v === 'string' && v) refs.add(v);
      if (Array.isArray(v)) v.forEach((x) => typeof x === 'string' && refs.add(x));
    }
    if (k === 'photos' && Array.isArray(v)) v.forEach((x) => typeof x === 'string' && refs.add(x));
    walk(v);
  }
})(data);

test('every file the data points at exists in the repository', () => {
  const missing = [...refs].filter((p) => !/^https?:/.test(p) && !p.startsWith('data:') && !existsSync(new URL(p, ROOT)));
  assert.deepEqual(missing, [], 'missing files: ' + missing.join(', '));
});

test('the data carries a numeric version the app can compare', () => {
  assert.equal(typeof data.version, 'number');
  assert.ok(data.version > 0);
});

test('no link in the data is plain http', () => {
  const bad = JSON.stringify(data).match(/"http:\/\/[^"]+"/g) || [];
  assert.deepEqual(bad, []);
});

test('the official destinations are https and marked verified with a date', () => {
  for (const key of ['party', 'deputy']) {
    const link = data.links[key];
    assert.match(link.canonical, /^https:\/\/www\.facebook\.com\//, key + ' canonical must be an https Facebook URL');
    assert.equal(link.status, 'verified', key + ' must record its verification status');
    assert.match(link.verified, /^\d{4}-\d{2}-\d{2}$/, key + ' must record the verification date');
  }
  assert.match(data.links.official.url, /^https:\/\/altagamoa\.org\/$/, 'the central site must be the https URL');
  assert.equal(data.links.official.status, 'verified');
});

test('the same data is embedded in both copies of the app', () => {
  const embed = (html) => {
    const start = html.indexOf('<script type="application/json" id="embedded-data">');
    const from = start + '<script type="application/json" id="embedded-data">'.length;
    return JSON.parse(html.slice(from, html.indexOf('</script>', from)));
  };
  const web = embed(read('index.html'));
  const apk = embed(read('app/src/main/assets/index.html'));
  assert.equal(web.version, data.version, 'the embedded copy must match data/public-data.json');
  assert.deepEqual(web.links, data.links);
  assert.equal(apk.version, web.version);
});

test('every workflow action is pinned to a full commit SHA', () => {
  for (const file of ['checks.yml', 'build-apk.yml']) {
    const yml = read('.github/workflows/' + file);
    const uses = [...yml.matchAll(/uses:\s*([^\s#]+)/g)].map((m) => m[1]);
    assert.ok(uses.length > 0, file + ' should use actions');
    for (const use of uses) {
      assert.match(use, /@[0-9a-f]{40}$/, file + ': ' + use + ' must be pinned to a 40-character SHA');
    }
  }
});

test('the APK workflow never deletes and recreates the release', () => {
  const yml = read('.github/workflows/build-apk.yml');
  assert.doesNotMatch(yml, /gh release delete/, 'deleting the release breaks every existing download link');
  assert.match(yml, /gh release upload/, 'updates must replace the asset inside the existing release');
  assert.match(yml, /upload-artifact/, 'a build for review must land as an artifact');
});

test('the Android wrapper keeps its allowlist and its privacy defaults', () => {
  const java = read('app/src/main/java/org/tagammu/gharbia/MainActivity.java');
  const manifest = read('app/src/main/AndroidManifest.xml');
  assert.match(java, /ALLOWED_HOSTS/, 'outbound hosts must be an explicit allowlist');
  assert.match(java, /"https"\.equals\(scheme\)/, 'only https may leave the app');
  assert.match(java, /setAcceptThirdPartyCookies\(web, false\)/, 'third-party cookies must stay off');
  assert.match(java, /ActivityNotFoundException/, 'a device without a browser must not crash the app');
  assert.match(manifest, /android:allowBackup="false"/, 'app data must not be backed up');
  assert.match(manifest, /android:usesCleartextTraffic="false"/, 'cleartext traffic must stay off');
});

test('the panel only accepts document types that cannot run as a page on this origin', () => {
  const js = read('admin.js');
  const allow = (js.match(/const DOC_EXT=\[([^\]]+)\]/) || [])[1] || '';
  assert.match(allow, /'pdf'/);
  assert.doesNotMatch(allow, /html|svg|js|xml/, 'an uploaded .html/.svg would be served from this origin');
  assert.match(js, /نوع الملف غير مسموح/, 'an unknown extension must be refused, not uploaded');
});

test('sub-frames are limited to the same allowlist as the main frame', () => {
  const java = read('app/src/main/java/org/tagammu/gharbia/MainActivity.java');
  assert.match(java, /isForMainFrame\(\)\) \{[\s\S]{0,400}hostAllowed/, 'an inner frame must be checked against the allowlist too');
});

test('the service worker never caches the admin panel', () => {
  const sw = read('sw.js');
  assert.match(sw, /admin\.html/, 'the panel must be excluded from the cache');
  assert.match(sw, /admin\.js/);
});

test('the public page allows the Facebook embed frame and nothing wider', () => {
  const html = read('index.html');
  const csp = (html.match(/http-equiv="Content-Security-Policy" content="([^"]*)"/) || [])[1] || '';
  const frame = (csp.split(';').map((s) => s.trim()).find((s) => s.startsWith('frame-src ')) || '');
  assert.match(frame, /https:\/\/www\.facebook\.com/, 'without frame-src the embed is blocked by default-src self');
  assert.doesNotMatch(frame, /\*|https:\s|https:$/, 'frame-src must name the exact hosts');
  assert.match(csp, /object-src 'none'/);
});

test('an APK is built for review on every branch, and a pull request never publishes', () => {
  const yml = read('.github/workflows/build-apk.yml');
  assert.match(yml, /pull_request:/, 'a pull request must produce an APK artifact for review');
  assert.match(yml, /head\.repo\.full_name == github\.repository/, 'fork PRs have no secrets and must be skipped, not failed');
  assert.match(yml, /name: apk-\$\{\{ github\.run_number \}\}/, 'the artifact must be named after the run');
  const publish = yml.slice(yml.indexOf('Publish to the existing release'));
  assert.match(publish, /if: github\.event_name == 'push' \|\| inputs\.publish/, 'a PR or a manual build must never publish');
  assert.doesNotMatch(publish, /pull_request/, 'no publish path may be reachable from a pull request');
});

test('the device checklist for the APK exists and is not empty', () => {
  const doc = read('docs/apk-device-test.md');
  assert.match(doc, /زر الرجوع/, 'it must list Android back navigation');
  assert.match(doc, /وضع الطيران/, 'it must list the offline case');
  assert.match(doc, /مفيش تمرير أفقي/, 'it must list the small-screen overflow case');
});
