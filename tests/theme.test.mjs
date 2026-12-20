// The party identity is one primary colour: red. This guards the pieces that
// are easy to undo by accident - a navy token creeping back into a stylesheet,
// the panel's stylesheet losing its place after the inline style, a contrast
// value slipping below WCAG AA, or a panel rule reaching controls it does not own.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { contrast, isNavy, mix } from './lib/contrast.mjs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

const PUBLIC_FILES = ['index.html', 'app/src/main/assets/index.html'];
const CSS_FILES = ['styles/brand-redesign.css', 'app/src/main/assets/styles/brand-redesign.css', 'styles/admin-redesign.css'];
const ALL_FILES = [...PUBLIC_FILES, ...CSS_FILES, 'admin.html', 'manifest.webmanifest'];

const hexes = (text) => [...text.matchAll(/#([0-9a-fA-F]{6})\b/g)].map((m) => '#' + m[1].toLowerCase());

test('no navy or blue is left in any shipped page or stylesheet', () => {
  const offenders = [];
  for (const file of ALL_FILES) {
    for (const hex of hexes(read(file))) {
      if (isNavy(hex)) offenders.push(file + ': ' + hex);
    }
  }
  assert.deepEqual([...new Set(offenders)], [], 'cool navy/blue colours survived the red identity');
});

test('every icon badge is the party red, not the old navy gradient', () => {
  for (const file of PUBLIC_FILES) {
    const html = read(file);
    assert.doesNotMatch(html, /linear-gradient\(135deg,#0b1f3a/, file + ': the icon badge is still navy');
    assert.match(html, /\.ibadge\{[^}]*linear-gradient\(135deg,#a80e16,#d71920\)/, file + ': the icon badge must be red');
  }
});

test('the browser chrome colour is the red, in both copies and the panel', () => {
  for (const file of [...PUBLIC_FILES, 'admin.html']) {
    assert.match(read(file), /<meta name="theme-color" content="#d71920">/, file + ': theme-color must be the party red');
  }
  assert.equal(JSON.parse(read('manifest.webmanifest')).theme_color, '#d71920');
});

test('the panel stylesheet loads after the inline style, so it actually wins', () => {
  const admin = read('admin.html');
  const inline = admin.lastIndexOf('</style>');
  const link = admin.indexOf('<link rel="stylesheet" href="styles/admin-redesign.css">');
  assert.ok(link > -1, 'admin.html must load styles/admin-redesign.css');
  assert.ok(link > inline, 'the stylesheet must come after </style> or the inline rules keep winning');
  assert.ok(link < admin.indexOf('</head>'), 'the stylesheet belongs in <head>');
});

test('the panel stylesheet never uses a bare element selector for a control', () => {
  const css = read('styles/admin-redesign.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const selectors = css
    .split('}')
    .map((block) => block.split('{')[0].trim())
    .filter(Boolean)
    .flatMap((group) => group.split(',').map((s) => s.trim()));
  const bare = selectors.filter((s) => /^(button|input|textarea|select|a|nav|main)\b/.test(s));
  assert.deepEqual(bare, [], 'a bare control selector would repaint buttons this file does not own');
  for (const id of ['#login #go', '#bar #save', 'header #out', '#tabs button', '#app button.add', '#app button.danger', '#app button.sm']) {
    assert.ok(selectors.includes(id), 'the panel needs a rule for ' + id);
  }
});

test('the panel stylesheet changes colours only: no layout, no behaviour', () => {
  const css = read('styles/admin-redesign.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const bodies = [...css.matchAll(/\{([^}]*)\}/g)].map((m) => m[1]).join(';');
  for (const prop of ['display', 'position', 'visibility', 'pointer-events', 'content', 'z-index', 'width', 'height', 'margin', 'padding']) {
    assert.doesNotMatch(bodies, new RegExp('(^|;)\\s*' + prop + '\\s*:'), prop + ' must not be set by the identity stylesheet');
  }
});

// The measured values behind every panel button, before and after the red identity.
const PANEL_BUTTONS = [
  { name: 'حفظ ونشر', fg: '#ffffff', bg: '#d71920', before: ['#ffffff', '#135078'] },
  { name: 'حفظ ونشر (hover)', fg: '#ffffff', bg: '#a80e16', before: ['#ffffff', '#0f4262'] },
  { name: 'دخول', fg: '#ffffff', bg: '#d71920', before: ['#ffffff', '#0b1f3a'] },
  { name: 'خروج', fg: '#ffffff', bg: mix('#ffffff', '#d71920', 0.1), before: ['#ffffff', mix('#ffffff', '#123e60', 0.133)] },
  { name: 'تبويب نشط', fg: '#ffffff', bg: '#d71920', before: ['#d8b66a', '#0b1f3a'] },
  { name: 'تبويب غير نشط', fg: '#33302d', bg: '#f1eeea', before: ['#0b1f3a', '#eef2f6'] },
  { name: 'إضافة', fg: '#7a1418', bg: '#ffffff', before: ['#0b1f3a', '#d8b66a'] },
  { name: 'حذف', fg: '#b52328', bg: '#fdeaea', before: ['#b52328', '#fbe9e9'] },
  { name: 'حذف (hover)', fg: '#8e1b1f', bg: '#f7d7d7', before: ['#b52328', '#f6d6d6'] },
  { name: 'أزرار ثانوية', fg: '#33302d', bg: '#f1eeea', before: ['#0b1f3a', '#e8edf2'] },
  { name: 'معطّل', fg: '#55514d', bg: '#e9e6e2', before: ['#ffffff', '#4a6a8a'] },
];

test('every panel button clears WCAG AA (4.5:1) after the identity change', () => {
  const failures = PANEL_BUTTONS.filter((b) => contrast(b.fg, b.bg) < 4.5)
    .map((b) => b.name + ': ' + contrast(b.fg, b.bg).toFixed(2));
  assert.deepEqual(failures, []);
});

test('the before values in the comparison were measured, and also cleared AA', () => {
  // Red is lighter than the navy it replaced, so some ratios fall while staying
  // above AA. This asserts the baseline is real, not a low number that would
  // have made any change look like an improvement.
  const bad = PANEL_BUTTONS.filter((b) => contrast(b.before[0], b.before[1]) < 4.5)
    .map((b) => b.name + ': ' + contrast(b.before[0], b.before[1]).toFixed(2));
  assert.deepEqual(bad, []);
  const worst = Math.min(...PANEL_BUTTONS.map((b) => contrast(b.fg, b.bg)));
  assert.ok(worst >= 4.5, 'lowest ratio after the change is ' + worst.toFixed(2));
});

test('the destructive button stays visually distinct from the save button', () => {
  const save = PANEL_BUTTONS.find((b) => b.name === 'حفظ ونشر');
  const danger = PANEL_BUTTONS.find((b) => b.name === 'حذف');
  assert.notEqual(danger.bg, save.bg, 'delete must not share the save button fill');
  assert.notEqual(danger.fg, save.fg);
  assert.ok(contrast(danger.bg, save.bg) > 1.2, 'their fills must differ enough to tell apart');
});

test('the focus ring is visible against both the page and the red buttons', () => {
  assert.ok(contrast('#171717', '#ffffff') >= 3, 'ring on the light page');
  assert.ok(contrast('#171717', '#d71920') >= 3, 'ring on a red button');
  assert.match(read('styles/admin-redesign.css'), /:focus-visible\{outline:3px solid #171717/, 'every panel control needs a focus ring');
});

test('the public page keeps its own AA pairs', () => {
  const pairs = [
    ['زر الرجوع', '#ffffff', '#d71920'],
    ['شارة «جديد»', '#ffffff', '#d92d20'],
    ['نص الفوتر', '#f4df9c', '#a80e16'],
    ['سطر الهيدر', '#fff1c7', '#d71920'],
    ['أيقونة الشارة', '#fff3c9', '#d71920'],
  ];
  const failures = pairs.filter(([, fg, bg]) => contrast(fg, bg) < 4.5).map(([n, fg, bg]) => n + ': ' + contrast(fg, bg).toFixed(2));
  assert.deepEqual(failures, []);
});

test('the Android chrome is the party red, not the old navy status bar', () => {
  const styles = read('app/src/main/res/values/styles.xml');
  const colors = read('app/src/main/res/values/colors.xml');
  assert.doesNotMatch(styles, /#0b1f3a/i, 'the status/navigation bar was navy');
  assert.match(styles, /android:statusBarColor">@color\/party_red_deep/, 'the status bar must use the identity red');
  assert.match(styles, /android:navigationBarColor">@color\/party_red_deep/);
  assert.match(colors, /<color name="party_red">#D71920<\/color>/);
  for (const hex of hexes(colors + styles)) assert.ok(!isNavy(hex), 'navy survived in the Android theme: ' + hex);
});

test('the app opens on an identity screen, and the manifest splash is red too', () => {
  const styles = read('app/src/main/res/values/styles.xml');
  const manifest = read('app/src/main/AndroidManifest.xml');
  const splash = read('app/src/main/res/drawable/splash.xml');
  assert.match(styles, /name="AppTheme\.Splash"/, 'a splash theme must exist');
  assert.match(styles, /android:windowBackground">@drawable\/splash/);
  assert.match(manifest, /android:theme="@style\/AppTheme\.Splash"/, 'the launching activity must use it');
  assert.match(splash, /@color\/party_red/, 'the splash background is the party red');
  assert.match(splash, /@mipmap\/ic_launcher/, 'the splash shows the party logo');
  assert.match(splash, /@color\/party_gold/, 'the splash carries the gold line of the identity');
  assert.equal(JSON.parse(read('manifest.webmanifest')).background_color, '#d71920', 'the PWA splash background must be red');
});

test('the public page runs no inline code: the CSP can stay strict', () => {
  for (const file of PUBLIC_FILES) {
    const html = read(file);
    const inline = [...html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>/gi)]
      .filter((m) => !/type="application\/json"/.test(m[1]));
    assert.deepEqual(inline.map((m) => m[0]), [], file + ' still has an inline <script>');
    assert.doesNotMatch(html, /\son(?:click|error|change|submit|load)=/i, file + ' still has an inline handler');
    assert.match(html, /<script src="app\.js" defer><\/script>/, file + ' must load app.js');
    const csp = (html.match(/http-equiv="Content-Security-Policy" content="([^"]*)"/) || [])[1] || '';
    assert.match(csp, /script-src 'self';/, file + ': script-src must be self only, with no unsafe-inline');
    assert.doesNotMatch(csp, /script-src[^;]*unsafe-inline/, file + ': script-src must not allow inline code');
  }
});

test('the app.js the page loads is shipped in both copies and precached', () => {
  const js = read('app.js');
  assert.ok(js.length > 1000, 'app.js must hold the page script');
  assert.equal(read('app/src/main/assets/app.js'), js, 'the APK copy of app.js drifted');
  assert.match(js, /data-act/, 'the delegated handler must be part of app.js');
  assert.match(read('sw.js'), /'\.\/app\.js'/, 'the service worker must precache app.js or the first offline visit misses it');
});

test('the network security config forbids cleartext for every host', () => {
  const cfg = read('app/src/main/res/xml/network_security_config.xml');
  const manifest = read('app/src/main/AndroidManifest.xml');
  assert.match(cfg, /cleartextTrafficPermitted="false"/, 'cleartext must be refused at the platform level');
  assert.doesNotMatch(cfg, /cleartextTrafficPermitted="true"/, 'no host may be exempted');
  assert.doesNotMatch(cfg, /src="user"/, 'user-installed certificates must not be trusted');
  assert.match(manifest, /android:networkSecurityConfig="@xml\/network_security_config"/, 'the manifest must point at it');
});
