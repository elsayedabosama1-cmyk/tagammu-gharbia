// يضمن إن المزامنة ما تقدرش تحوّل قراءة فاشلة أو قديمة أو من صفحة تانية إلى «مفيش تغيير».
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

const PAGE = '1171295809393770';
const post = {
  id: PAGE + '_1',
  created_time: '2026-12-17T14:00:03+0000',
  message: 'نص البوست',
  permalink_url: 'https://www.facebook.com/permalink.php?story_fbid=1',
};
const nowIso = () => new Date().toISOString();
const hoursAgo = (h) => new Date(Date.now() - h * 3600 * 1000).toISOString();
const hoursAhead = (h) => new Date(Date.now() + h * 3600 * 1000).toISOString();
const dump = (extra = {}) => ({ page_id: PAGE, retrieved_at: nowIso(), http_status: 200, count: 1, posts: [post], ...extra });
const refused = (r, why) => {
  assert.equal(r.code, 2, why + ' — expected exit 2, got ' + r.code + ': ' + r.out);
  assert.match(r.out, /READ FAILED/, why);
};

test('a fresh, complete dump is accepted', () => {
  const r = run(dump());
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /^OK:/m);
});

test('a bare list of posts is refused: it proves nothing about the read', () => refused(run([post]), 'bare list'));
test('a dump without retrieved_at is refused', () => refused(run(dump({ retrieved_at: undefined })), 'no retrieved_at'));
test('a dump without http_status is refused', () => refused(run(dump({ http_status: undefined })), 'no http_status'));
test('a dump without count is refused', () => refused(run(dump({ count: undefined })), 'no count'));
test('a count that is a string is refused', () => refused(run(dump({ count: '1' })), 'string count'));
test('a stale dump is refused instead of reported as no change', () => {
  const r = run(dump({ retrieved_at: hoursAgo(24) }));
  refused(r, 'stale');
  assert.match(r.out, /قديمة/);
});
test('a read timestamped in the future is refused', () => refused(run(dump({ retrieved_at: hoursAhead(30) })), 'future read'));
test('an empty result is refused', () => refused(run(dump({ count: 0, posts: [] })), 'empty'));
test('a count that disagrees with the posts is refused', () => refused(run(dump({ count: 5 })), 'count mismatch'));
test('a graph error status is refused', () => refused(run(dump({ http_status: 400 })), 'http 400'));
test('a dump from another page is refused', () => refused(run(dump({ page_id: '999999999' })), 'wrong page'));
test('a post without a stable id is refused', () => {
  refused(run(dump({ posts: [{ ...post, id: undefined }] })), 'no id');
});
test('a post id that belongs to another page is refused', () => {
  refused(run(dump({ posts: [{ ...post, id: '999999999_5' }] })), 'foreign post id');
});
test('a post with an unreadable created_time is refused', () => {
  refused(run(dump({ posts: [{ ...post, created_time: 'not-a-date' }] })), 'bad date');
});
test('a post dated in the future is refused', () => {
  refused(run(dump({ posts: [{ ...post, created_time: hoursAhead(30) }] })), 'future post');
});
test('duplicate post ids are refused', () => {
  refused(run(dump({ count: 2, posts: [post, { ...post }] })), 'duplicate ids');
});
test('a permalink from another domain is refused', () => {
  refused(run(dump({ posts: [{ ...post, permalink_url: 'https://evil.example/x' }] })), 'foreign host');
});
test('a permalink that is not https is refused', () => {
  refused(run(dump({ posts: [{ ...post, permalink_url: 'http://www.facebook.com/x' }] })), 'http link');
});
test('a post with no message and no date is refused instead of silently dropped', () => {
  refused(run(dump({ count: 2, posts: [post, { id: PAGE + '_2' }] })), 'dropped post');
});
test('an older dump can still be accepted when its age is allowed explicitly', () => {
  const r = run(dump({ retrieved_at: hoursAgo(24) }), ['--max-age-hours=48']);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /^OK:/m);
});
