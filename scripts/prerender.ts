// Build-time prerender of every destination route, so deep links work without JavaScript.
// Writes dist/<route>/index.html: the built index.html with that destination's <title>, meta
// description and the #panel pre-filled (same structure main.ts showPanel renders). With JS on,
// main.ts re-renders the same #panel on load, so behaviour is unchanged.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import type { Plugin, ResolvedConfig } from 'vite';
import { ENTRIES, type Entry } from '../src/content.ts';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

// Only allow safe link schemes in the static markup.
const safeHref = (h: string) => (/^(https?:|mailto:|\/)/i.test(h) ? h : '#');

function panelHtml(e: Entry): string {
  const red = /IN BUILD|CONSTRUCTION/.test(e.status) ? ' red' : '';
  const body = [
    ...e.lines.map((l) => `<p>${esc(l)}</p>`),
    ...(e.links ?? []).map((l) => `<a href="${esc(safeHref(l.href))}" target="_blank" rel="noopener">→ ${esc(l.label)}</a>`),
  ].join('');
  return (
    `<p class="p-place">${esc(`${e.time} · ${e.place}`)}</p>\n` +
    `    <h1 class="p-title">${esc(e.title)}</h1>\n` +
    `    <p class="p-status${red}">${esc(e.status)}</p>\n` +
    `    <div class="p-body">${body}</div>`
  );
}

export function renderRoute(html: string, e: Entry): string {
  const title = esc(`${e.title} — AFTER HOURS`);
  const desc = esc(e.lines[0] ?? e.status);
  const out = html
    .replace(/<title>[^<]*<\/title>/, () => `<title>${title}</title>`)
    .replace(/(<meta name="description" content=")[^"]*(")/, (_m, a, b) => a + desc + b)
    .replace(/(<meta property="og:title" content=")[^"]*(")/, (_m, a, b) => a + title + b)
    .replace(/(<meta property="og:description" content=")[^"]*(")/, (_m, a, b) => a + desc + b)
    .replace(/<aside id="panel"([^>]*?)\s+hidden>/, '<aside id="panel"$1>')
    .replace(
      /<p class="p-place"><\/p>\s*<h1 class="p-title"><\/h1>\s*<p class="p-status"><\/p>\s*<div class="p-body"><\/div>/,
      () => panelHtml(e),
    );
  if (!out.includes(`<h1 class="p-title">${esc(e.title)}</h1>`) || /<aside id="panel"[^>]*\bhidden\b/.test(out)) {
    throw new Error(`[prerender] #panel markup in index.html changed; cannot prerender ${e.route}`);
  }
  return out;
}

export function prerenderRoutes(): Plugin {
  let cfg: ResolvedConfig;
  return {
    name: 'after-hours:prerender-routes',
    apply: 'build',
    configResolved(c) { cfg = c; },
    async closeBundle() {
      const outDir = resolve(cfg.root, cfg.build.outDir);
      const html = await readFile(join(outDir, 'index.html'), 'utf8');
      for (const e of ENTRIES) {
        if (!/^\/[a-z0-9/-]+$/.test(e.route)) throw new Error(`[prerender] unsafe route ${e.route}`);
        const dir = join(outDir, e.route);
        await mkdir(dir, { recursive: true });
        await writeFile(join(dir, 'index.html'), renderRoute(html, e));
      }
      cfg.logger.info(`[prerender] ${ENTRIES.length} routes: ${ENTRIES.map((e) => e.route).join(' ')}`);
    },
  };
}
