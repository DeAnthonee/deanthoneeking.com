#!/usr/bin/env node
import { createServer } from 'node:http';
import { readdir, readFile } from 'node:fs/promises';
import { extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const SITE = 'https://deanthoneeking.com';
const REPO = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.html': 'text/html', '.xml': 'application/xml', '.txt': 'text/plain' };

async function serve(root) {
  const base = resolve(root);
  const server = createServer(async (request, response) => {
    try {
      let path = decodeURIComponent(new URL(request.url, SITE).pathname);
      if (path.endsWith('/')) path += 'index.html';
      const file = join(base, path);
      if (!file.startsWith(base + sep)) throw new Error('outside root');
      const body = await readFile(file);
      response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
      response.end(body);
    } catch {
      response.writeHead(404);
      response.end();
    }
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  return server;
}

async function htmlPages(root, dir = root) {
  const found = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...await htmlPages(root, path));
    else if (entry.name.endsWith('.html') && entry.name !== '404.html') {
      const web = relative(root, path).split(sep).join('/');
      found.push({ file: path, page: `${SITE}/${web.replace(/(^|\/)index\.html$/, '$1').replace(/\.html$/, '')}` });
    }
  }
  return found;
}

function headText(html) {
  const bare = html.replace(/<!--[\s\S]*?-->|<(script|style|noscript)\b[\s\S]*?<\/\1\s*>/gi, '');
  return bare.split(/<\/head\s*>|<body\b/i)[0];
}

const tidy = (text) => (text ?? '').replace(/\s+/g, ' ').trim();

export function readTitle(html) {
  return tidy(headText(html).match(/<title[^>]*>([\s\S]*?)<\/title\s*>/i)?.[1]);
}

function readMeta(html, wanted) {
  for (const [tag] of headText(html).matchAll(/<meta\b(?:"[^"]*"|'[^']*'|[^'">])*>/gi)) {
    const attributes = {};
    for (const [, name, double, single] of tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
      attributes[name.toLowerCase()] = double ?? single;
    }
    if (attributes.name?.toLowerCase() === wanted) return tidy(attributes.content);
  }
  return '';
}

export const readDescription = (html) => readMeta(html, 'description');
const isNoindex = (html) => /\bnoindex\b/i.test(readMeta(html, 'robots'));

export function googlebotAllowed(robots, path) {
  const groups = [];
  let group = null;
  let naming = false;
  for (const line of robots.split(/\r?\n/)) {
    const match = line.split('#')[0].match(/^\s*([a-z-]+)\s*:\s*(.*?)\s*$/i);
    if (!match) continue;
    const key = match[1].toLowerCase();
    const value = match[2];
    if (key === 'user-agent') {
      if (!naming) groups.push(group = { agents: [], rules: [] });
      group.agents.push(value.toLowerCase());
      naming = true;
    } else if (key === 'allow' || key === 'disallow') {
      naming = false;
      if (group && value) group.rules.push({ allow: key === 'allow', value });
    }
  }
  const named = (agent) => groups.filter((g) => g.agents.includes(agent));
  const chosen = named('googlebot').length ? named('googlebot') : named('*');
  const matches = chosen.flatMap((g) => g.rules).filter(({ value }) => {
    const pattern = value.replace(/[.+?^{}()|[\]\\]|\$(?!$)/g, '\\$&').replace(/\*/g, '.*');
    return new RegExp(`^${pattern}`).test(path);
  });
  matches.sort((a, b) => b.value.length - a.value.length || Number(b.allow) - Number(a.allow));
  return matches[0]?.allow ?? true;
}

async function fetchText(origin, path) {
  const response = await fetch(origin + path, { signal: AbortSignal.timeout(20000) });
  const text = await response.text();
  return { ok: response.ok, status: response.status, text };
}

export async function check({ url, root = REPO } = {}) {
  const server = url ? null : await serve(root);
  const origin = url ? url.replace(/\/+$/, '') : `http://127.0.0.1:${server.address().port}`;
  const problems = [];
  const pages = [];
  try {
    const robots = await fetchText(origin, '/robots.txt');
    if (!robots.ok) problems.push(`/robots.txt: HTTP ${robots.status}`);
    const sitemapLine = new RegExp(`^\\s*sitemap\\s*:\\s*${SITE.replaceAll('.', '\\.')}/sitemap\\.xml\\s*$`, 'im');
    if (!sitemapLine.test(robots.text)) problems.push(`/robots.txt: does not name ${SITE}/sitemap.xml`);

    const sitemap = await fetchText(origin, '/sitemap.xml');
    const isSitemap = sitemap.ok && /<urlset\b/.test(sitemap.text);
    if (!isSitemap) problems.push(`/sitemap.xml: not a sitemap (HTTP ${sitemap.status})`);
    const listed = isSitemap
      ? [...sitemap.text.matchAll(/<loc>\s*([^<]*?)\s*<\/loc>/g)].map((m) => m[1].replaceAll('&amp;', '&'))
      : [];
    if (isSitemap && !listed.length) problems.push('/sitemap.xml: lists no pages');
    if (!url) {
      for (const { file, page } of await htmlPages(resolve(root))) {
        if (!listed.includes(page) && !isNoindex(await readFile(file, 'utf8'))) {
          problems.push(`${page}: not listed in sitemap.xml`);
        }
      }
    }

    for (const page of [...new Set(listed)].sort()) {
      if (!page.startsWith(`${SITE}/`)) {
        problems.push(`${page}: not a ${SITE} address`);
        continue;
      }
      const path = page.slice(SITE.length);
      if (!googlebotAllowed(robots.text, path)) problems.push(`${page}: blocked for Googlebot`);
      const response = await fetchText(origin, path);
      if (!response.ok) {
        problems.push(`${page}: HTTP ${response.status}`);
        continue;
      }
      if (isNoindex(response.text)) problems.push(`${page}: noindex page must not be listed`);
      pages.push({ page, title: readTitle(response.text), description: readDescription(response.text) });
    }
  } finally {
    server?.closeAllConnections();
    server?.close();
  }

  for (const field of ['title', 'description']) {
    for (const entry of pages) {
      if (!entry[field]) problems.push(`${entry.page}: missing ${field}`);
      else {
        const others = pages.filter((o) => o !== entry && o[field] === entry[field]).map((o) => o.page);
        if (others.length) problems.push(`${entry.page}: repeated ${field}, same as ${others.join(', ')}`);
      }
    }
  }
  return { pages, problems: problems.sort() };
}

export function report({ pages, problems }) {
  return [
    ...pages.flatMap((p) => [p.page, `  title: ${p.title}`, `  description: ${p.description}`]),
    ...problems.map((p) => `FAIL ${p}`),
    `${pages.length} pages checked, ${problems.length} problems`,
  ].join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const result = await check({ url: process.argv[2] });
  console.log(report(result));
  process.exitCode = result.problems.length ? 1 : 0;
}
