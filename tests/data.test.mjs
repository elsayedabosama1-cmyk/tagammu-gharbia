// سلامة بيانات الموقع: الشكل، التكرار، التواريخ، الروابط، ومنع أي بيانات
// شخصية من التسريب للمستودع العام. القيم البشرية بس هي اللي بتتفحص كنصوص،
// لأن مسارات الصور والأرقام فيها أرقام تشبه أرقام التليفونات وهي مش كده.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const DATA = JSON.parse(readFileSync(new URL('../data/public-data.json', import.meta.url), 'utf8'));

const REQUIRED = {
  siteTitle: 'string', tagline: 'string', governorateSecretary: 'string',
  departments: 'array', centers: 'array', areas: 'array', secretariats: 'array',
  deputies: 'array', advisoryCouncil: 'object', mediaTeam: 'array', unions: 'array',
  events: 'array', news: 'array', services: 'array', social: 'object', links: 'object',
  version: 'number', updated: 'string', texts: 'object',
};

// الحقول اللي بيعرضها الموقع كنص للزائر
const TEXT_KEYS = new Set(['name', 'title', 'leader', 'sub', 'description', 'tagline', 'siteTitle', 'governorateSecretary', 'pdfName', 'role', 'note', 'footer', 'label']);

function walk(node, path = '', out = []) {
  if (Array.isArray(node)) { node.forEach((v, i) => walk(v, path + '[' + i + ']', out)); return out; }
  if (!node || typeof node !== 'object') return out;
  for (const [k, v] of Object.entries(node)) {
    if (typeof v === 'string' && TEXT_KEYS.has(k)) out.push([path + '.' + k, v]);
    if (typeof v === 'string' && k === 'body') out.push([path + '.body', v]);
    walk(v, path + '.' + k, out);
  }
  return out;
}
const texts = walk(DATA);
const ids = (arr, key = 'id') => (arr || []).map((x) => x && x[key]).filter(Boolean);

test('the data carries the shape the app reads', () => {
  for (const [key, type] of Object.entries(REQUIRED)) {
    if (type === 'array') assert.ok(Array.isArray(DATA[key]), key + ' must be a list');
    else assert.equal(typeof DATA[key], type, key + ' must be a ' + type);
  }
  assert.ok(DATA.departments.length > 0 && DATA.news.length >= 0, 'the sections must exist even when empty');
});

test('no field the visitor sees carries markup', () => {
  const bad = texts.filter(([, v]) => /<[a-z!/]/i.test(v)).map(([p]) => p);
  assert.deepEqual(bad, [], 'these fields would be escaped on screen but should not carry markup: ' + bad.join(', '));
});

test('no phone number or national ID sits in a text the visitor sees', () => {
  const phones = texts.filter(([, v]) => /(^|\D)01[0-9]{9}(\D|$)/.test(v)).map(([p, v]) => p + ': ' + v.slice(0, 40));
  const nationalIds = texts.filter(([, v]) => /(^|\D)[23][0-9]{13}(\D|$)/.test(v)).map(([p]) => p);
  assert.deepEqual(phones, [], 'a phone number is in public text: ' + phones.join(' | '));
  assert.deepEqual(nationalIds, [], 'a national ID is in public text: ' + nationalIds.join(', '));
});

test('no two posts share an id, and no two people share a name inside one list', () => {
  const postIds = ids(DATA.fbFeed && DATA.fbFeed.posts);
  assert.equal(new Set(postIds).size, postIds.length, 'duplicate post ids in the feed');
  for (const key of ['departments', 'centers', 'areas', 'secretariats', 'deputies', 'mediaTeam']) {
    const names = (DATA[key] || []).map((x) => (x && x.name || '').trim()).filter(Boolean);
    assert.equal(new Set(names).size, names.length, key + ' has two entries with the same name');
  }
});

test('the same photo is not used as the face of two different people', () => {
  const seen = new Map();
  const clash = [];
  for (const key of ['deputies', 'mediaTeam']) {
    for (const person of DATA[key] || []) {
      const photo = person && (person.photo || person.logo);
      if (!photo) continue;
      const name = (person.name || '').trim();
      if (seen.has(photo) && seen.get(photo) !== name) clash.push(photo + ': ' + seen.get(photo) + ' / ' + name);
      seen.set(photo, name);
    }
  }
  assert.deepEqual(clash, []);
});

test('every timestamp is a real past time', () => {
  const now = Date.now();
  const future = [];
  (function scan(node, path) {
    if (Array.isArray(node)) return node.forEach((v, i) => scan(v, path + '[' + i + ']'));
    if (!node || typeof node !== 'object') return;
    for (const [k, v] of Object.entries(node)) {
      if (k === 'ts' && typeof v === 'number' && v > now + 86400000) future.push(path + '.ts');
      if (typeof v === 'number' && k === 'ts' && !(v > 0)) future.push(path + '.ts (not a time)');
      scan(v, path + '.' + k);
    }
  })(DATA, '');
  assert.deepEqual(future, [], 'a timestamp points at the future: ' + future.join(', '));
  assert.ok(Date.parse(DATA.updated) <= Date.now(), 'the data cannot be updated in the future');
});

test('every navigation link is https on an approved host', () => {
  const approved = ['www.facebook.com', 'facebook.com', 'altagamoa.org'];
  // full_picture/picture مصادر صور من CDN فيسبوك، مش روابط تنقّل
  const IMAGE_KEYS = new Set(['full_picture', 'picture', 'photo', 'logo', 'governorPhoto', 'mediaLogo']);
  const bad = [];
  (function scan(node, path) {
    if (Array.isArray(node)) return node.forEach((v, i) => scan(v, path + '[' + i + ']'));
    if (!node || typeof node !== 'object') return;
    for (const [k, v] of Object.entries(node)) {
      if (typeof v === 'string' && /^https?:\/\//.test(v) && !IMAGE_KEYS.has(k)) {
        let u;
        try { u = new URL(v); } catch (e) { bad.push(path + '.' + k + ' is not a URL'); continue; }
        if (u.protocol !== 'https:') bad.push(path + '.' + k + ' is not https');
        else if (!approved.includes(u.hostname)) bad.push(path + '.' + k + ' host ' + u.hostname + ' is not approved');
      }
      scan(v, path + '.' + k);
    }
  })(DATA, '');
  assert.deepEqual(bad, [], bad.join(' | '));
});

test('the official links stay verified with a real date and a canonical destination', () => {
  for (const key of ['party', 'deputy']) {
    const link = DATA.links[key];
    assert.equal(link.status, 'verified', key + ' must stay verified');
    assert.match(link.canonical, /^https:\/\/www\.facebook\.com\/[A-Za-z0-9._-]+\/?$/, key + ' canonical must be a page URL, not a share link');
    assert.ok(!Number.isNaN(Date.parse(link.verified)), key + ' needs a real verification date');
    assert.ok(Date.parse(link.verified) <= Date.now());
  }
  assert.equal(DATA.links.official.url, 'https://altagamoa.org/');
});

test('every published item that the app renders has a title or a body', () => {
  const empty = [];
  for (const key of ['news', 'events']) {
    for (const [i, item] of (DATA[key] || []).entries()) {
      const hasSomething = item && (item.title || item.name || item.pdf || (Array.isArray(item.body) && item.body.length) || item.photo);
      if (!hasSomething) empty.push(key + '[' + i + ']');
    }
  }
  assert.deepEqual(empty, [], 'an item with nothing to show would render as a blank card: ' + empty.join(', '));
});
