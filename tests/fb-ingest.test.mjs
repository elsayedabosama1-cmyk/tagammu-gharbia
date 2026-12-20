// يضمن إن المزامنة ما تقدرش تحوّل قراءة فاشلة أو قديمة إلى «مفيش تغيير».
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SCRIPT = new URL('../tools/fb_ingest.py', import.meta.url).pathname;
const dir = mkdtempSync(join(tmpdir(), 'fbfeed-'));

function run(payload, extra = []) {
  const file = join(dir, `feed-${Math.random().toString(36).slice(2)}.json`);
  writeFileSync(file, JSON.stringify(payload));
  try {
    const out = execFileSync('python3', [SCRIPT, '--check', ...extra, file], { encoding: 'utf8' });
    return { code: 0, out };
  } catch (e) {
    return { code: e.status, out: (e.stdout || '') + (e.stderr || '') };
  }
}

const post = {
  id: '1171295809393770_1',
  created_time: '2026-12-17T14:00:03+0000',
  message: 'نص البوست',
  permalink_url: 'https://www.facebook.com/1',
};
const nowIso = () => new Date().toISOString();
const hoursAgo = (h) => new Date(Date.now() - h * 3600 * 1000).toISOString();

test('a fresh, complete dump is accepted', () => {
  const r = run({ page_id: '1171295809393770', retrieved_at: nowIso(), count: 1, posts: [post] });
  assert.equal(r.code, 0);
  assert.match(r.out, /^OK:/m);
});

test('a bare list of posts is refused: it proves nothing about the read', () => {
  const r = run([post]);
  assert.equal(r.code, 2);
  assert.match(r.out, /READ FAILED/);
});

test('a dump without retrieved_at is refused', () => {
  const r = run({ page_id: '1171295809393770', count: 1, posts: [post] });
  assert.equal(r.code, 2);
  assert.match(r.out, /READ FAILED/);
});

test('a stale dump is refused instead of reported as no change', () => {
  const r = run({ page_id: '1171295809393770', retrieved_at: hoursAgo(24), count: 1, posts: [post] });
  assert.equal(r.code, 2);
  assert.match(r.out, /READ FAILED/);
  assert.match(r.out, /قديمة/);
});

test('an empty result is refused', () => {
  const r = run({ page_id: '1171295809393770', retrieved_at: nowIso(), count: 0, posts: [] });
  assert.equal(r.code, 2);
  assert.match(r.out, /READ FAILED/);
});

test('a count that disagrees with the posts is refused', () => {
  const r = run({ page_id: '1171295809393770', retrieved_at: nowIso(), count: 5, posts: [post] });
  assert.equal(r.code, 2);
  assert.match(r.out, /READ FAILED/);
});

test('a graph error status is refused', () => {
  const r = run({ page_id: '1171295809393770', retrieved_at: nowIso(), http_status: 400, count: 1, posts: [post] });
  assert.equal(r.code, 2);
  assert.match(r.out, /READ FAILED/);
});

test('an older dump can still be accepted when its age is allowed explicitly', () => {
  const r = run({ page_id: '1171295809393770', retrieved_at: hoursAgo(24), count: 1, posts: [post] }, ['--max-age-hours=48']);
  assert.equal(r.code, 0);
  assert.match(r.out, /^OK:/m);
});
