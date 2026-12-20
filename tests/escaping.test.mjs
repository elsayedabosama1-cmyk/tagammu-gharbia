// Regression tests for the HTML that index.html builds from data/public-data.json.
//
// They load the real functions out of index.html and render hostile values through
// them, so a change that stops escaping a data-driven field fails here instead of
// shipping to the public site. Run with: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ROOT = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, ROOT), 'utf8');
// الصفحة بتحمّل السكربت من app.js بعد ما اتشال الـinline (CSP صارم)
const html = read('app.js');

function sourceOf(name) {
  const start = html.indexOf(`function ${name}(`);
  if (start === -1) return null;
  let depth = 0;
  for (let i = html.indexOf('{', start); i < html.length; i++) {
    if (html[i] === '{') depth++;
    else if (html[i] === '}') {
      depth--;
      if (depth === 0) return html.slice(start, i + 1);
    }
  }
  throw new Error(`unbalanced braces in ${name}()`);
}

const FUNCS = ['esc', 'attr', 'asset', 'pic', 'apics', 'isPost', 'empty', 'actList', 'tile', 'render'];
const written = [];
const stubEl = () => ({
  classList: { add() {}, remove() {}, contains: () => false },
  set innerHTML(v) { written.push(v); },
  set textContent(v) {},
  style: {},
});
const ctx = {
  REMOTE: false,
  BASE: 'https://example.test/',
  NEWSINCE: 0,
  icon: () => '<i></i>',
  document: { getElementById: stubEl },
  window: { scrollTo() {} },
};
vm.createContext(ctx);
vm.runInContext(FUNCS.map(sourceOf).filter(Boolean).join('\n'), ctx);

const BREAKOUT = /onerror="alert\(1\)"|onmouseover="alert\(1\)"|onclick="openUrl\('/;

test('esc keeps plain text intact', () => {
  assert.equal(ctx.esc('خبر عادي'), 'خبر عادي');
  assert.equal(ctx.esc('a & b < c'), 'a &amp; b &lt; c');
});

test('attr escapes both quote kinds so a value cannot leave its attribute', () => {
  assert.equal(typeof ctx.attr, 'function', 'index.html needs an attr() escaper for attribute values');
  assert.equal(ctx.attr('x" onclick="alert(1)'), 'x&quot; onclick=&quot;alert(1)');
  assert.equal(ctx.attr("x' onclick='alert(1)"), 'x&#39; onclick=&#39;alert(1)');
  assert.equal(ctx.attr(null), '');
});

test('pic() keeps a photo path inside src and data-l', () => {
  const out = ctx.pic('photos/a.jpg" onerror="alert(1)');
  assert.doesNotMatch(out, /onerror="alert\(1\)"/);
  assert.ok(out.includes('src="photos/a.jpg&quot; onerror=&quot;alert(1)"'), out);
  assert.ok(out.includes('data-l="photos/a.jpg&quot; onerror=&quot;alert(1)"'), out);
});

test('actList() escapes the permalink, the pdf path and the photo path', () => {
  const out = ctx.actList([
    {
      title: 'خبر',
      ts: 1,
      url: "https://facebook.com/p/1');alert(1);//",
      pdf: 'files/a.pdf" onmouseover="alert(1)',
      photo: 'photos/b.jpg" onerror="alert(1)',
      body: ['نص الخبر'],
    },
  ]);
  assert.doesNotMatch(out, BREAKOUT, 'a data-driven value escaped its attribute');
  assert.ok(out.includes('data-u="https://facebook.com/p/1&#39;);alert(1);//"'), out);
  assert.ok(out.includes('data-p="files/a.pdf&quot; onmouseover=&quot;alert(1)"'), out);
  assert.ok(out.includes('src="photos/b.jpg&quot; onerror=&quot;alert(1)"'), out);
  assert.ok(out.includes('data-act="open"'), 'the permalink button dispatches through the delegated handler: ' + out);
});

test('actList() still escapes the text fields it always escaped', () => {
  const out = ctx.actList([{ title: '<b>x</b>', ts: 1, body: ['<script>alert(1)</script>'] }]);
  assert.doesNotMatch(out, /<script>/);
  assert.ok(out.includes('&lt;script&gt;alert(1)&lt;/script&gt;'), out);
});

test('tile() escapes the folder name it shows', () => {
  const out = ctx.tile('<i>', '<img src=x onerror=alert(1)>', 'data-act="folder" data-ctx="home" data-path="0"');
  assert.doesNotMatch(out, /<img src=x onerror=alert\(1\)>/);
  assert.ok(out.includes('&lt;img src=x onerror=alert(1)&gt;'), out);
});

test('render() escapes the title it shows', () => {
  written.length = 0;
  ctx.render('<img src=x onerror=alert(1)>', '<p>ok</p>');
  const out = written.join('');
  assert.doesNotMatch(out, /<img src=x onerror=alert\(1\)>/);
  assert.ok(out.includes('&lt;img src=x onerror=alert(1)&gt;'), out);
});

// pcard()/item() render every person and entity card, so they must escape too.
const ctx2 = {
  REMOTE: false,
  BASE: 'https://example.test/',
  FEM: ['سالي', 'ميرفت'],
  AVSVG: '<svg></svg>',
  toast() {},
  URL,
  document: { baseURI: 'https://example.test/index.html' },
};
vm.createContext(ctx2);
vm.runInContext(
  ['esc', 'attr', 'asset', 'pic', 'avatar', 'titled', 'pcard', 'item', 'safeUrl']
    .map(sourceOf)
    .filter(Boolean)
    .join('\n'),
  ctx2
);

test('pcard() escapes the name, the role and the sub line', () => {
  const out = ctx2.pcard('<img src=x onerror=alert(1)>', '<img src=y onerror=alert(2)>', '<img src=z onerror=alert(3)>');
  assert.doesNotMatch(out, /<img/i, 'a data value became a real element');
  assert.doesNotMatch(out, /onerror="/i, 'a data value became a real attribute');
  assert.ok(out.includes('&lt;img src=y onerror=alert(2)&gt;'), out);
  assert.ok(out.includes('&lt;img src=x onerror=alert(1)&gt;'), out);
  assert.ok(out.includes('&lt;img src=z onerror=alert(3)&gt;'), out);
});

test('item() escapes the title and the sub line', () => {
  const out = ctx2.item('<img src=x onerror=alert(1)>', '<img src=y onerror=alert(2)>');
  assert.doesNotMatch(out, /<img/i, 'a data value became a real element');
  assert.doesNotMatch(out, /onerror="/i, 'a data value became a real attribute');
});

test('safeUrl() keeps https and refuses every other scheme', () => {
  assert.equal(ctx2.safeUrl('https://www.facebook.com/share/abc/'), 'https://www.facebook.com/share/abc/');
  for (const bad of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'data:text/html,<script>alert(1)</script>', 'intent://x#Intent;end', 'file:///etc/passwd', 'content://x', '  ', null]) {
    assert.equal(ctx2.safeUrl(bad), '', 'safeUrl must refuse ' + String(bad));
  }
});

test('every icon the page asks for exists, so no control renders an empty box', () => {
  const iconsBlock = html.slice(html.indexOf('const ICONS={'), html.indexOf('};', html.indexOf('const ICONS={')));
  const defined = new Set([...iconsBlock.matchAll(/"([a-z]+)":/g)].map((m) => m[1]));
  const asked = new Set([
    ...[...html.matchAll(/btn\('([a-z]+)'/g)].map((m) => m[1]),
    ...[...html.matchAll(/icon\('([a-z]+)'/g)].map((m) => m[1]),
    ...[...html.matchAll(/tile\(ICONS\[f\.icon\]\?f\.icon:'([a-z]+)'/g)].map((m) => m[1]),
  ]);
  const missing = [...asked].filter((k) => !defined.has(k));
  assert.deepEqual(missing, [], 'icons used but not defined: ' + missing.join(', '));
  assert.ok(html.includes("ICONS[n]||ICONS.pin"), 'an unknown icon must fall back to a drawn shape, never an empty svg');
});

test('the web page and the APK asset copy are identical', () => {
  assert.equal(
    read('app/src/main/assets/index.html'),
    read('index.html'),
    'index.html and app/src/main/assets/index.html drifted apart; copy the change to both'
  );
});
