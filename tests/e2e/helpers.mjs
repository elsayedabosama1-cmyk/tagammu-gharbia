// Shared fixtures: the real public data, served in place of raw.githubusercontent,
// and a fake GitHub API so no test ever touches the live repository or a real token.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const DATA = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/public-data.json'), 'utf8'));
export const FAKE_TOKEN = 'github_pat_e2e_not_a_real_token';

export const clone = (value) => JSON.parse(JSON.stringify(value));

const b64 = (text) => Buffer.from(text, 'utf8').toString('base64');

// A one-pixel JPEG, enough for the panel's resize() + canvas pipeline.
export const TINY_JPEG = Buffer.from(
  '/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==',
  'base64'
);

export async function servePublicData(page, data = DATA) {
  await page.route('https://raw.githubusercontent.com/**', (route) => {
    if (route.request().url().includes('data/public-data.json')) {
      return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(data) });
    }
    return route.fulfill({ status: 404, body: '' });
  });
}

export function githubMock(initial = {}) {
  const state = {
    mode: 'ok', // ok | 401 | nopush
    calls: [],
    sha: 'sha-1',
    data: clone(initial.data || DATA),
    puts: [],
    conflictOnce: false,
  };
  const json = (body, status = 200) => ({
    status,
    contentType: 'application/json',
    headers: {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': '*',
      'access-control-allow-methods': 'GET,PUT,POST,PATCH,OPTIONS',
    },
    body: JSON.stringify(body),
  });

  async function handle(route) {
    const req = route.request();
    const url = new URL(req.url());
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,PUT,POST,PATCH,OPTIONS' }, body: '' });
    const p = url.pathname.replace(/^\/repos\/[^/]+\/[^/]+/, '');
    state.calls.push(req.method() + ' ' + p);

    if (state.mode === '401') return route.fulfill(json({ message: 'Bad credentials' }, 401));
    if (req.method() === 'GET' && p === '') return route.fulfill(json({ permissions: state.mode === 'nopush' ? { pull: true } : { push: true } }));
    if (req.method() === 'GET' && p.startsWith('/contents/data/public-data.json')) {
      return route.fulfill(json({ sha: state.sha, content: b64(JSON.stringify(state.data)) }));
    }
    if (req.method() === 'PUT' && p.startsWith('/contents/data/public-data.json')) {
      const body = JSON.parse(req.postData() || '{}');
      if (state.conflictOnce) {
        state.conflictOnce = false;
        // someone else published a newer version between the load and this save
        state.data = clone(state.data);
        state.data.version += 1;
        state.data.texts = { ...(state.data.texts || {}), footer: 'نص اتعدل من مكان تاني' };
        state.sha = 'sha-theirs';
        return route.fulfill(json({ message: 'sha does not match' }, 409));
      }
      state.puts.push(JSON.parse(Buffer.from(body.content, 'base64').toString('utf8')));
      state.sha = 'sha-' + (state.puts.length + 1);
      return route.fulfill(json({ content: { sha: state.sha } }));
    }
    if (req.method() === 'POST' && p === '/git/blobs') return route.fulfill(json({ sha: 'blob-1' }));
    if (req.method() === 'GET' && p.startsWith('/git/ref/heads/')) return route.fulfill(json({ object: { sha: 'commit-0' } }));
    if (req.method() === 'GET' && p.startsWith('/git/commits/')) return route.fulfill(json({ tree: { sha: 'tree-0' } }));
    if (req.method() === 'POST' && p === '/git/trees') return route.fulfill(json({ sha: 'tree-1' }));
    if (req.method() === 'POST' && p === '/git/commits') return route.fulfill(json({ sha: 'commit-1' }));
    if (req.method() === 'PATCH' && p.startsWith('/git/ref/heads/')) return route.fulfill(json({ object: { sha: 'commit-1' } }));
    if (req.method() === 'PUT' && (p.startsWith('/contents/photos/') || p.startsWith('/contents/files/'))) {
      state.uploads = (state.uploads || []).concat(p);
      return route.fulfill(json({ content: { sha: 'file-1' } }));
    }
    return route.fulfill(json({ message: 'unmocked ' + req.method() + ' ' + p }, 500));
  }

  return { state, handle };
}

export async function login(page, token = FAKE_TOKEN) {
  await page.fill('#tok', token);
  await page.click('#go');
  await page.waitForSelector('#app:not([hidden])');
}
