// Draws every card (light/dark, wide/narrow) and writes README.md.
import { readFileSync, writeFileSync } from 'node:fs';
const root = new URL('../', import.meta.url);
const read = f => JSON.parse(readFileSync(new URL(f, root), 'utf8'));
const c = read('config.json'), data = read('data/contributions.json'), face = read('data/portrait.json');
const themes = {
  light: { ink: '#1f2328', dim: '#59636e', accent: '#c0201c', levels: ['#f3ebea', '#f6c1bd', '#ea8680', '#d64540', '#ab1915'] },
  dark: { ink: '#f0f6fc', dim: '#9198a1', accent: '#ff4d42', levels: ['#251b1d', '#5e1a1c', '#96231f', '#d93a30', '#ff4d42'] },
};
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const n = x => +x.toFixed(2);
const font = { // 5x7
  A: ['01110','10001','10001','11111','10001','10001','10001'], D: ['11110','10001','10001','10001','10001','10001','11110'],
  F: ['11111','10000','10000','11110','10000','10000','10000'], H: ['10001','10001','10001','11111','10001','10001','10001'],
  M: ['10001','11011','10101','10101','10001','10001','10001'], O: ['01110','10001','10001','10001','10001','10001','01110'],
  S: ['01111','10000','10000','01110','00001','00001','11110'], T: ['11111','00100','00100','00100','00100','00100','00100'],
  U: ['10001','10001','10001','10001','10001','10001','01110'],
};
const pixels = (word, gap = 1) => Array.from({ length: 7 }, (_, r) => [...word].map(ch => {
  if (!font[ch]) throw new Error(`No pixel letter for "${ch}"`);
  return font[ch][r];
}).join('0'.repeat(gap)));
const svg = (w, h, t, title, body, css = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${n(h)}" width="${w}" height="${n(h)}" role="img" aria-label="${esc(title)}"><style>
text{font-family:ui-monospace,SFMono-Regular,"SF Mono",Menlo,Consolas,monospace;fill:${t.ink}}.d{fill:${t.dim}}.a{fill:${t.accent}}.b{font-weight:700}
${css}@media(prefers-reduced-motion:reduce){*{animation:none!important}}</style>${body}</svg>`;
const reveal = '.c{animation:in .5s ease-out backwards}@keyframes in{from{opacity:0}}';
// One path per colour per column keeps files small and lets columns appear in turn.
const grid = (cols, pitch, t, x0 = 0, y0 = 0) => cols.map((col, i) => {
  const by = {}, s = n(pitch * 0.8);
  col.forEach((l, r) => { if (l != null) (by[l] ??= []).push(`M${n(x0 + i * pitch)} ${n(y0 + r * pitch)}h${s}v${s}h-${s}z`); });
  return `<g class="c" style="animation-delay:${i * 18}ms">${Object.entries(by).map(([l, p]) => `<path fill="${t.levels[l]}" d="${p.join('')}"/>`).join('')}</g>`;
}).join('');

// Halftone: dark tones grow on light backgrounds, light tones grow on dark ones.
function portrait(t, size, th) {
  const p = size / face.length;
  return face.map((row, y) => `<path class="c" style="animation-delay:${y * 14}ms" fill="${t.accent}" d="${row.map((v, x) => {
    if (v == null) return '';
    const s = n(p * (0.12 + 0.84 * (th === 'light' ? 1 - v / 20 : v / 20)));
    return `M${n((x + 0.5) * p - s / 2)} ${n((y + 0.5) * p - s / 2)}h${s}v${s}h-${s}z`;
  }).join('')}"/>`).join('');
}
function banner(t, narrow, th) {
  const rows = [...pixels(c.name[0]), ...Array(3).fill('0'.repeat(41)), ...pixels(c.name[1])];
  const cols = Array.from({ length: rows[0].length }, (_, x) => rows.map(r => r[x] === '1' ? 4 : 0));
  const size = narrow ? 190 : 240, w = narrow ? 400 : 840, x0 = narrow ? 0 : 272, y0 = narrow ? 206 : 0;
  const pitch = (w - x0) / (cols.length - 0.2), h = y0 + 17 * pitch;
  const study = narrow ? `<g font-size="13">${c.study.map((l, i) => `<text x="212" y="${46 + i * 20}">${esc(l)}</text>`).join('')}</g>` : '';
  return svg(w, Math.max(h, size), t, c.name.join(' '), portrait(t, size, th) + study + grid(cols, pitch, t, x0, narrow ? y0 : Math.max(0, (size - 17 * pitch) / 2)), reveal);
}
function timeline(t, narrow) {
  const w = narrow ? 400 : 840, fs = narrow ? 13 : 15, step = narrow ? 52 : 36, top = 58;
  const month = d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });
  const y = i => top + i * step, last = c.timeline.length - 1;
  const rows = c.timeline.map((e, i) => {
    const X = narrow ? [26, 90, 166] : [32, 112, 206];
    const node = `<rect x="2" y="${y(i) - 10}" width="11" height="11" fill="${i === last ? t.dim : t.accent}"/>`;
    const text = e.text && (narrow ? `<text x="26" y="${y(i) + 19}" class="d">${esc(e.text)}</text>` : `<text x="330" y="${y(i)}">${esc(e.text)}</text>`);
    return `${node}<text x="${X[0]}" y="${y(i)}" class="a">${e.sha ?? ''}</text><text x="${X[1]}" y="${y(i)}" class="d">${month(e.date)}</text><text x="${X[2]}" y="${y(i)}" class="b">${esc(e.name)}</text>${text}`;
  }).join('');
  const body = `<g font-size="${fs}"><text x="0" y="18" class="d">$ git log --graph</text><path d="M7.5 ${y(0)}V${y(last) - 6}" stroke="${t.levels[2]}" stroke-width="2"/>${rows}</g>`;
  return svg(w, y(last) + 14, t, 'Project timeline', body);
}
function stack(t, narrow) {
  const w = narrow ? 400 : 840, fs = narrow ? 12 : 15, step = narrow ? 27 : 30, top = 64, x0 = narrow ? 112 : 200, gap = narrow ? 58 : 130;
  const head = c.stack.projects.map((p, i) => `<text x="${x0 + i * gap}" y="${top - 18}" class="d">${esc(p)}</text>`).join('');
  const rows = Object.entries(c.stack.tools).map(([name, used], r) => `<text x="0" y="${top + r * step + 12}" class="b">${esc(name)}</text>` +
    used.map((u, i) => `<rect x="${x0 + i * gap}" y="${top + r * step}" width="${narrow ? 44 : 100}" height="14" fill="${t.levels[u ? 3 : 0]}"/>`).join('')).join('');
  return svg(w, top + Object.keys(c.stack.tools).length * step, t, 'Tools used in each project', `<g font-size="${fs}"><text x="0" y="18" class="d">$ ls stack/</text>${head}${rows}</g>`);
}
function activity(t, narrow) {
  const w = narrow ? 400 : 840, weeks = narrow ? data.weeks.slice(-27) : data.weeks, pitch = w / (weeks.length - 0.2);
  // First and last weeks can be partial; place each day by its weekday.
  const cols = weeks.map(wk => { const col = Array(7).fill(null); wk.forEach(([d, , l]) => { col[new Date(d + 'T00:00:00Z').getUTCDay()] = l; }); return col; });
  const sum = narrow ? weeks.flat().reduce((a, d) => a + d[1], 0) : data.total;
  const label = `${sum} contributions in the last ${narrow ? '6 months' : 'year'}`;
  return svg(w, 34 + 7 * pitch, t, label, `<text x="0" y="18" font-size="${narrow ? 13 : 15}" class="d">${label}</text>${grid(cols, pitch, t, 0, 34)}`, reveal);
}
const cards = { banner, timeline, stack, activity };
for (const [name, draw] of Object.entries(cards)) for (const th of ['light', 'dark']) for (const narrow of [false, true])
  writeFileSync(new URL(`assets/${name}-${th}${narrow ? '-narrow' : ''}.svg`, root), draw(themes[th], narrow, th));

const pic = (name, alt) => `<picture>
<source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="assets/${name}-dark-narrow.svg">
<source media="(max-width: 600px)" srcset="assets/${name}-light-narrow.svg">
<source media="(prefers-color-scheme: dark)" srcset="assets/${name}-dark.svg">
<img src="assets/${name}-light.svg" width="100%" alt="${esc(alt)}">
</picture>`;
const list = c.timeline.map(e => `${e.name}${e.text ? ` (${e.text})` : ''}, ${e.date.slice(0, 7)}`).join('; ');
const tools = c.stack.projects.map((p, i) => `${p}: ${Object.entries(c.stack.tools).filter(([, u]) => u[i]).map(([k]) => k).join(', ')}`).join('. ');
const entries = items => items.map(f => {
  const links = Object.entries(f.links).map(([k, u]) => `[${k}](${u})`).join(' · ');
  return `**${f.name}**  \n${f.text}${links ? `  \n${links}` : ''}`;
}).join('\n\n');
writeFileSync(new URL('README.md', root), `${pic('banner', 'Portrait of Mahmoud Mostafa beside the name in contribution squares')}

${c.role}${c.linkedin ? `\n\n[LinkedIn](${c.linkedin})` : ''}

## Selected work

${entries(c.featured)}

## University projects

${entries(c.university)}

## Timeline

${pic('timeline', `Latest commit per project: ${list}`)}

## Stack

${pic('stack', `Tools per project. ${tools}`)}

## Activity

${pic('activity', 'Contribution calendar')}
`);
console.log('Rendered 16 cards and README.md');
