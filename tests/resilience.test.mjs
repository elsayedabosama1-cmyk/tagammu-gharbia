// A network drop must never look like a successful save. Reads may retry on
// their own; writes must not, because the request may have landed before the
// connection died. This guards that rule in the source.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const js = read('admin.js');
const html = read('admin.html');

test('only reads retry themselves after a network failure', () => {
  const block = js.slice(js.indexOf('async function gh('), js.indexOf('const b64d='));
  assert.match(block, /catch\(net\)/, 'a dropped connection must be caught, not left as a raw TypeError');
  assert.match(block, /if\(method==='GET'&&_try<2\)/, 'the automatic retry must be limited to GET');
  assert.match(block, /e\.network=true/, 'a failed write must be marked so the panel can offer a manual retry');
  assert.doesNotMatch(block, /method!=='GET'&&_try<\d/, 'no write may be retried automatically');
});

test('a failed save offers a manual retry and never claims success', () => {
  const save = js.slice(js.indexOf('async function save('), js.indexOf("$('#go').addEventListener"));
  assert.match(save, /if\(e\.network\)offerRetry\(/, 'the panel must offer «حاول تاني» instead of retrying by itself');
  assert.match(save, /fail\(e\)/, 'the failure must still be reported');
  assert.doesNotMatch(save, /toast\('تم الحفظ'\)[\s\S]{0,80}catch/, 'no success message on the failure path');
});

test('uploads report a partial failure and offer a manual retry', () => {
  assert.match(js, /رفع الصور ما وصلش للسيرفر/, 'a dropped photo upload must say so');
  assert.match(js, /رفع الملف ما وصلش للسيرفر/, 'a dropped document upload must say so');
  assert.match(js, /اترفع '\+tot\+' صورة قبل الخطأ/, 'a partial batch must say how many landed');
});

test('the retry bar exists, is hidden by default, and is a real button', () => {
  assert.match(html, /<div id="retry" hidden>/, 'the retry bar must start hidden');
  assert.match(html, /id="retrygo"[^>]*type="button"[^>]*>حاول تاني</, 'the retry control must be a labelled button');
  assert.match(html, /id="retrymsg"/, 'the bar must carry the reason');
});

test('the token is never written to localStorage', () => {
  assert.doesNotMatch(js, /localStorage\.setItem\('adminTok'/, 'the token belongs in sessionStorage only');
  assert.match(js, /sessionStorage\.setItem\('adminTok'/, 'the session must survive a reload');
});
