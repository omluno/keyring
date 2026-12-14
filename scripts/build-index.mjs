// Builds public/index.html from README.md on every deploy (wrangler.jsonc → build), so the page is always the README.
// No dependencies: it renders the Markdown this README uses (headings, paragraphs, quotes, tables, code, lists).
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

const { title, body } = render(readFileSync(new URL('../README.md', import.meta.url), 'utf8'));
writeFileSync(new URL('../public/index.html', import.meta.url), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="The public signing keys Omluno's releases are checked against.">
<style>
:root { --bg: #f8fafc; --card: #ffffff; --fg: #0f172a; --muted: #475569; --line: #e2e8f0; --accent: #2563eb; --code: #f1f5f9; --quote: #eff6ff; --quote-line: #bfdbfe; color-scheme: light; }
@media (prefers-color-scheme: dark) { :root { --bg: #0b1220; --card: #111a2e; --fg: #e2e8f0; --muted: #94a3b8; --line: #1e293b; --accent: #60a5fa; --code: #0f172a; --quote: #0f1f3d; --quote-line: #1e3a8a; color-scheme: dark; } }
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--fg); font: 16px/1.6 ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
main { max-width: 820px; margin: 0 auto; padding: 48px max(16px, env(safe-area-inset-left)) 64px; }
article { background: var(--card); border: 1px solid var(--line); border-radius: 16px; padding: 32px clamp(18px, 4vw, 40px); }
h1 { font-size: 30px; line-height: 1.2; margin: 0 0 8px; letter-spacing: -0.01em; }
h2 { font-size: 20px; margin: 32px 0 10px; }
p, li { color: var(--muted); }
strong { color: var(--fg); }
a { color: var(--accent); }
code { font: 0.88em ui-monospace, SFMono-Regular, Menlo, monospace; background: var(--code); padding: 1px 5px; border-radius: 5px; overflow-wrap: anywhere; }
pre { background: var(--code); border: 1px solid var(--line); border-radius: 10px; padding: 14px 16px; overflow-x: auto; }
pre code { background: none; padding: 0; overflow-wrap: normal; }
blockquote { margin: 16px 0; background: var(--quote); border-left: 4px solid var(--quote-line); border-radius: 8px; padding: 2px 16px; }
blockquote p { color: var(--fg); }
.table { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; font-size: 15px; }
th, td { text-align: left; vertical-align: top; padding: 10px 12px; border-bottom: 1px solid var(--line); }
th { font-weight: 600; color: var(--fg); }
td { color: var(--muted); }
td:first-child { white-space: nowrap; }
@media (max-width: 600px) { thead { display: none; } tr { display: block; padding: 10px 0; border-bottom: 1px solid var(--line); } td { display: block; border: 0; padding: 2px 0; } td:first-child { white-space: normal; margin-bottom: 4px; } }
footer { margin-top: 20px; font-size: 14px; color: var(--muted); text-align: center; }
</style>
</head>
<body>
<main>
<article>
${body}
</article>
<footer><a href="https://github.com/omluno/keyring">github.com/omluno/keyring</a></footer>
</main>
</body>
</html>
`);
console.log('public/index.html built from README.md');
