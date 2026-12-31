import assert from 'node:assert/strict';
import { execFile, spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { SITE, check, googlebotAllowed, report } from '../scripts/check-search-basics.mjs';

const page = (title, description) => `<!doctype html><html><head>${title ? `<title>${title}</title>` : ''}`
  + `${description ? `<meta name="description" content="${description}">` : ''}</head><body></body></html>`;
const sitemap = (...paths) => `<urlset>${paths.map((p) => `<url><loc>${SITE}${p}</loc></url>`).join('')}</urlset>`;
const good = {
  'robots.txt': `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`,
  'sitemap.xml': sitemap('/', '/a/'),
  'index.html': page('Home', "The home page's words"),
  'a/index.html': page('A', 'About A'),
};

async function problemsFor(t, changes) {
  const root = await mkdtemp(join(tmpdir(), 'seo-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  for (const [name, body] of Object.entries({ ...good, ...changes })) {
    if (body === null) continue;
    await mkdir(dirname(join(root, name)), { recursive: true });
    await writeFile(join(root, name), body);
  }
  return (await check({ root })).problems;
}

test('this repo passes and lists every page', async () => {
  const result = await check();
  assert.deepEqual(result.problems, []);
  assert.deepEqual(result.pages.map((p) => p.page), [`${SITE}/`, `${SITE}/projects/bowling/`, `${SITE}/projects/inplay/`]);
});

test('output is the same on every run', async () => {
  assert.equal(report(await check()), report(await check()));
});

test('a complete site has no problems', async (t) => {
  assert.deepEqual(await problemsFor(t, {}), []);
});

for (const [name, changes, expected] of [
  ['missing title', { 'a/index.html': page('', 'About A') }, /\/a\/: missing title/],
  ['missing description', { 'a/index.html': page('A', '') }, /\/a\/: missing description/],
  ['repeated title', { 'a/index.html': page('Home', 'About A') }, /\/a\/: repeated title/],
  ['repeated description', { 'a/index.html': page('A', "The home page's words") }, /\/a\/: repeated description/],
  ['unlisted page', { 'sitemap.xml': sitemap('/') }, /\/a\/: not listed/],
  ['listed page that is gone', { 'a/index.html': null }, /\/a\/: HTTP 404/],
  ['blocked Googlebot', { 'robots.txt': `User-agent: Googlebot\nDisallow: /\nSitemap: ${SITE}/sitemap.xml\n` }, /blocked for Googlebot/],
  ['unnamed sitemap', { 'robots.txt': 'User-agent: *\nAllow: /\n' }, /does not name/],
  ['missing robots.txt', { 'robots.txt': null }, /robots\.txt: HTTP 404/],
  ['missing sitemap', { 'sitemap.xml': null }, /not a sitemap/],
  ['listed noindex page', { 'a/index.html': `<meta name="robots" content="noindex, nofollow">${page('A', 'About A')}` }, /\/a\/: noindex page/],
]) {
  test(`fails on ${name}`, async (t) => {
    const problems = await problemsFor(t, changes);
    assert.ok(problems.some((p) => expected.test(p)), problems.join('\n'));
  });
}

test('a noindex page may be left out of the sitemap', async (t) => {
  const hidden = `<meta content="NOINDEX" name="robots">${page('Hidden', 'Not for search')}`;
  assert.deepEqual(await problemsFor(t, { 'hidden.html': hidden }), []);
});

test('the longest robots rule wins and Googlebot has its own group', () => {
  assert.equal(googlebotAllowed('User-agent: *\nDisallow: /\nAllow: /a/', '/a/'), true);
  assert.equal(googlebotAllowed('User-agent: *\nDisallow: /\nUser-agent: Googlebot\nAllow: /', '/a/'), true);
  assert.equal(googlebotAllowed('User-agent: *\nDisallow: /*.html$', '/x.html'), false);
});

const script = fileURLToPath(new URL('../scripts/check-search-basics.mjs', import.meta.url));

test('the command exits 0 on this repo', () => {
  assert.equal(spawnSync(process.execPath, [script]).status, 0);
});

test('the command exits 1 and prints FAIL for a problem found at a URL', async (t) => {
  const files = { ...good, 'a/index.html': page('', 'About A') };
  const server = createServer((request, response) => {
    const path = request.url.slice(1);
    const body = files[path === '' || path.endsWith('/') ? `${path}index.html` : path];
    response.writeHead(body === undefined ? 404 : 200);
    response.end(body);
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  t.after(() => server.close());
  const { code, stdout } = await new Promise((done) => {
    execFile(process.execPath, [script, `http://127.0.0.1:${server.address().port}`],
      (error, stdout) => done({ code: error?.code ?? 0, stdout }));
  });
  assert.equal(code, 1);
  assert.match(stdout, /^FAIL https:\/\/deanthoneeking\.com\/a\/: missing title$/m);
  assert.match(stdout, /^2 pages checked, 1 problems$/m);
});
