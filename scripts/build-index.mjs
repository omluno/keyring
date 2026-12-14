// Builds public/index.html from README.md on every deploy (wrangler.jsonc → build), so the page is always the README,
// looking as it does on GitHub: rendered by GitHub's own Markdown API and styled with github-markdown-css 5.9.0
// (MIT, public/github-markdown.css, license in scripts/). If GitHub can't be reached during a build, the small
// renderer below is used instead, so a deploy never fails because of it.
import { readFileSync, writeFileSync } from 'node:fs';

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// inline: [text](link) (its text may be `code`), `code`, **bold**; repo-relative links point at the served file
const codeBold = (s) => s.split(/(`[^`]+`)/).map((p) => (p.length > 1 && p.startsWith('`') && p.endsWith('`') ? `<code>${esc(p.slice(1, -1))}</code>` : esc(p).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>'))).join('');
const inline = (s) => {
  let out = '';
  let last = 0;
  for (const m of s.matchAll(/\[([^\]]+)\]\(([^)\s]+)\)/g)) {
    const href = m[2].startsWith('public/') ? `/${m[2].slice(7)}` : m[2];
    out += codeBold(s.slice(last, m.index)) + `<a href="${esc(href)}">${codeBold(m[1])}</a>`;
    last = m.index + m[0].length;
  }
  return out + codeBold(s.slice(last));
};

export function render(md) {
  const lines = md.replace(/\r/g, '').split('\n');
  const out = [];
  let i = 0;
  let title = 'Keyring';
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    if (l.startsWith('```')) {
      const code = [];
      for (i++; i < lines.length && !lines[i].startsWith('```'); i++) code.push(lines[i]);
      i++;
      out.push(`<pre><code>${esc(code.join('\n'))}</code></pre>`);
      continue;
    }
    const h = /^(#{1,3})\s+(.*)$/.exec(l);
    if (h) {
      if (h[1].length === 1) title = h[2];
      out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`);
      i++;
      continue;
    }
    if (l.startsWith('>')) {
      const q = [];
      for (; i < lines.length && lines[i].startsWith('>'); i++) q.push(lines[i].replace(/^>\s?/, ''));
      out.push(`<blockquote><p>${inline(q.join(' '))}</p></blockquote>`);
      continue;
    }
    if (l.startsWith('|')) {
      const rows = [];
      for (; i < lines.length && lines[i].startsWith('|'); i++) rows.push(lines[i]);
      const cells = (r) => r.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const [head, , ...body] = rows;
      out.push(`<div class="table"><table><thead><tr>${cells(head).map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${body.map((r) => `<tr>${cells(r).map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }
    if (/^(\d+\.|-)\s/.test(l)) {
      const ordered = /^\d+\./.test(l);
      const items = [];
      for (; i < lines.length && /^(\d+\.|-)\s/.test(lines[i]); i++) items.push(lines[i].replace(/^(\d+\.|-)\s+/, ''));
      out.push(`<${ordered ? 'ol' : 'ul'}>${items.map((x) => `<li>${inline(x)}</li>`).join('')}</${ordered ? 'ol' : 'ul'}>`);
      continue;
    }
    const p = [];
    for (; i < lines.length && lines[i].trim() && !/^(#|>|\||```|\d+\.\s|-\s)/.test(lines[i]); i++) p.push(lines[i]);
    out.push(`<p>${inline(p.join(' '))}</p>`);
  }
  return { title, body: out.join('\n') };
}


const md = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
const title = /^#\s+(.+)$/m.exec(md)?.[1] ?? 'Keyring';
let body;
try {
  const r = await fetch('https://api.github.com/markdown', {
    method: 'POST',
    headers: { accept: 'application/vnd.github+json', 'content-type': 'application/json', 'user-agent': 'omluno-keyring-build' },
    body: JSON.stringify({ text: md, mode: 'gfm', context: 'omluno/keyring' }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!r.ok) throw new Error(`GitHub answered ${r.status}`);
  body = await r.text();
  console.log('README rendered by GitHub');
} catch (e) {
  body = render(md).body;
  console.warn(`GitHub's renderer not reached (${e.message}): the simple renderer was used`);
}
// links to the served files: the repository's public/x is this site's /x
body = body.replace(/href="(?:https:\/\/github\.com\/omluno\/keyring\/blob\/main\/)?public\//g, 'href="/');

writeFileSync(new URL('../public/index.html', import.meta.url), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${esc(title)}</title>
<meta name="description" content="The public signing keys Omluno's releases are checked against.">
<link rel="stylesheet" href="/github-markdown.css">
<style>
body { margin: 0; background: #ffffff; }
@media (prefers-color-scheme: dark) { body { background: #0d1117; } }
.markdown-body { box-sizing: border-box; min-width: 200px; max-width: 980px; margin: 0 auto; padding: 45px; }
@media (max-width: 767px) { .markdown-body { padding: 15px; } }
</style>
</head>
<body>
<article class="markdown-body">
${body}
</article>
</body>
</html>
`);
console.log('public/index.html built from README.md');
