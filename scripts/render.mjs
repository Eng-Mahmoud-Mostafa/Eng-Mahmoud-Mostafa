// Draws every card and writes README.md. Edit config.json, then run: node scripts/render.mjs
import { readFileSync, writeFileSync, readdirSync, unlinkSync, mkdirSync } from 'node:fs';
const root = new URL('../', import.meta.url);
const read = f => JSON.parse(readFileSync(new URL(f, root), 'utf8'));
const c = read('config.json'), data = read('data/contributions.json'), face = read('data/portrait.json'), icons = read('data/icons.json');
const themes = {
  light: { bg: '#fdf5f1', tile: '#f7e4de', line: '#e3c5bd', ink: '#2a1614', dim: '#7a5751', accent: '#bd1f1a', levels: ['#f3dfd9', '#efb3aa', '#e27a70', '#cf3d35', '#9f1814'] },
  dark: { bg: '#170e0f', tile: '#2b1618', line: '#432326', ink: '#fbeeea', dim: '#b99690', accent: '#ff5545', levels: ['#2b1618', '#5e1a1c', '#96231f', '#d93a30', '#ff5545'] },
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
const pixels = word => Array.from({ length: 7 }, (_, r) => [...word].map(ch => {
  if (!font[ch]) throw new Error(`No pixel letter for "${ch}"`);
  return font[ch][r];
}).join('0'));
// Every card is a framed terminal panel.
const svg = (w, h, t, title, body, css = '', gap = 0) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(w)} ${n(h + gap)}" width="${n(w)}" height="${n(h + gap)}" role="img" aria-label="${esc(title)}"><style>
text{font-family:ui-monospace,SFMono-Regular,"SF Mono",Menlo,Consolas,monospace;fill:${t.ink}}.d{fill:${t.dim}}.a{fill:${t.accent}}.b{font-weight:700}
${css}@media(prefers-reduced-motion:reduce){*{animation:none!important}}</style><rect x=".5" y=".5" width="${n(w - 1)}" height="${n(h - 1)}" rx="10" fill="${t.bg}" stroke="${t.line}"/>${body}</svg>`;
const text = (x, y, s, cls = '', fs = '', extra = '') => `<text x="${n(x)}" y="${n(y)}"${cls && ` class="${cls}"`}${fs && ` font-size="${fs}"`}${extra}>${esc(s)}</text>`;
const mid = ' text-anchor="middle"';
const wrap = (s, max) => s.split(' ').reduce((ls, w) => { const l = ls.at(-1); if (l && (l + ' ' + w).length > max) ls.push(w); else ls[ls.length - 1] = l ? `${l} ${w}` : w; return ls; }, ['']);
const cells = (rows, pitch, x0, y0, color) => { // one path per colour
  const by = {}, s = n(pitch * 0.82);
  rows.forEach((r, y) => r.forEach((l, x) => { if (l != null) (by[l] ??= []).push(`M${n(x0 + x * pitch)} ${n(y0 + y * pitch)}h${s}v${s}h-${s}z`); }));
  return Object.entries(by).map(([l, p]) => `<path fill="${color[l]}" d="${p.join('')}"/>`).join('');
};
let seed = 7; // fixed, so daily refreshes only change real data
const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

// Halftone: dark tones grow on light backgrounds, light tones grow on dark ones.
function portrait(t, size, th, ox, oy) {
  const p = size / face.length;
  return `<g transform="translate(${ox} ${oy})">${face.map((row, y) => `<path fill="${t.accent}" d="${row.map((v, x) => {
    if (v == null) return '';
    const s = n(p * (0.12 + 0.84 * (th === 'light' ? 1 - v / 20 : v / 20)));
    return `M${n((x + 0.5) * p - s / 2)} ${n((y + 0.5) * p - s / 2)}h${s}v${s}h-${s}z`;
  }).join('')}"/>`).join('')}</g>`;
}
function banner(t, narrow, th) {
  seed = 7;
  const W = narrow ? 400 : 840, pad = narrow ? 18 : 24, size = narrow ? 200 : 252;
  const x0 = narrow ? pad : pad + size + 26, y0 = narrow ? pad + size + 16 : 30, w = W - x0 - pad;
  const blank = () => Array(41).fill(0);
  const name = [blank(), ...pixels(c.name[0]).map(r => [...r].map(Number)), blank(), blank(), ...pixels(c.name[1]).map(r => [...r].map(Number)), blank()].map(r => r.map(v => v ? 4 : 0));
  const pitch = w / 40.82, h = name.length * pitch;
  // The name shuffles into place, holds, then shuffles again.
  const noise = [0, 1, 2].map(k => `<g class="s s${k}">${cells(name.map(r => r.map(v => rnd() < 0.25 + k * 0.22 ? v : Math.floor(rnd() * 5))), pitch, x0, y0, t.levels)}</g>`).join('');
  const cx = x0 + w / 2, ty = y0 + h + (narrow ? 28 : 30), fs = narrow ? 13 : 15;
  const lines = c.tagline.map((l, i) => text(cx, ty + i * 21, l, 'b', fs, mid)).join('');
  const study = narrow ? c.study : [c.study.join(' ')];
  const ys = ty + c.tagline.length * 21 + 5;
  const small = [...study, c.place].map((l, i) => text(cx, ys + i * 19, l, 'd', narrow ? 12 : 13, mid)).join('');
  const H = Math.max(ys + study.length * 19 + 20, narrow ? 0 : size + 48);
  const css = `.s{opacity:0;animation:9s step-end infinite}.n{animation:n 9s step-end infinite}.s0{animation-name:a}.s1{animation-name:b}.s2{animation-name:e}
@keyframes a{0%{opacity:1}5%{opacity:0}}@keyframes b{0%{opacity:0}5%{opacity:1}10%{opacity:0}}@keyframes e{0%{opacity:0}10%{opacity:1}15%{opacity:0}}@keyframes n{0%{opacity:0}15%{opacity:1}}`;
  return svg(W, H, t, c.name.join(' '), portrait(t, size, th, narrow ? (W - size) / 2 : pad, narrow ? pad : (H - size) / 2) + noise + `<g class="n">${cells(name, pitch, x0, y0, t.levels)}</g>` + lines + small, css);
}
const month = d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const day = d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
function timeline(t, narrow) {
  const W = narrow ? 400 : 840, pad = narrow ? 18 : 24, fs = narrow ? 13 : 15, step = narrow ? 50 : 33, top = 74, last = c.timeline.length - 1;
  const y = i => top + i * step, x = pad + 26;
  const rows = c.timeline.map((e, i) => {
    const sha = e.sha ?? 'init', head = i ? '' : ' (HEAD -> main)';
    const node = `<rect x="${pad}" y="${y(i) - 11}" width="12" height="12" fill="${t.accent}"/>`;
    if (narrow) return node + `<text x="${x}" y="${y(i)}"><tspan class="a">${sha}${esc(head)}</tspan> <tspan class="b">${esc(e.name)}</tspan></text>` + text(x, y(i) + 19, e.text || month(e.date), 'd', 12);
    return node + `<text x="${x}" y="${y(i)}"><tspan class="a">${sha}${esc(head)}</tspan> <tspan class="b">${esc(e.name)}</tspan>${e.text ? `<tspan>: ${esc(e.text)}</tspan>` : ''}</text>` + text(W - pad, y(i), month(e.date), 'd', 13, ' text-anchor="end"');
  }).join('');
  return svg(W, y(last) + (narrow ? 38 : 24), t, 'Project timeline', `<g font-size="${fs}">${text(pad, 34, '$ git log --graph', 'b')}<path d="M${pad + 6} ${y(0) - 6}V${y(last) - 6}" stroke="${t.levels[2]}" stroke-width="2"/>${rows}</g>`);
}
function stack(t, narrow) {
  const W = narrow ? 400 : 840, pad = narrow ? 18 : 24, per = narrow ? 4 : 8, gap = 8, tw = (W - 2 * pad - (per - 1) * gap) / per, tall = 84, top = 52;
  const tiles = c.stack.map((name, i) => {
    if (!icons[name]) throw new Error(`No icon for ${name}`);
    const x = pad + (i % per) * (tw + gap), y = top + Math.floor(i / per) * (tall + gap);
    return `<rect x="${n(x)}" y="${y}" width="${n(tw)}" height="${tall}" rx="6" fill="${t.tile}"/><path transform="translate(${n(x + tw / 2 - 15)} ${y + 15}) scale(1.25)" fill="${t.ink}" d="${icons[name]}"/>${text(x + tw / 2, y + 69, name, '', 11.5, mid)}`;
  }).join('');
  return svg(W, top + Math.ceil(c.stack.length / per) * (tall + gap) + pad - gap, t, 'Tools I use', text(pad, 34, '$ ls stack/', 'b', narrow ? 13 : 15) + tiles);
}
function activity(t, narrow) {
  const W = narrow ? 400 : 840, pad = narrow ? 18 : 24, weeks = data.weeks, w = W - 2 * pad, pitch = w / (weeks.length - 0.18), top = 74;
  const grid = Array.from({ length: 7 }, (_, r) => weeks.map(wk => wk.find(([d]) => new Date(d + 'T00:00:00Z').getUTCDay() === r)?.[2] ?? null));
  let prev = '', lastX = -99;
  const months = weeks.map((wk, i) => {
    const m = month(wk[0][0]).slice(0, 3), x = pad + i * pitch; if (m === prev) return '';
    prev = m; if (x - lastX < (narrow ? 42 : 30) || x > pad + w - 22) return ''; lastX = x; return text(x, top - 9, m, 'd', 11);
  }).join('');
  const total = `${data.total} contributions`;
  return svg(W, top + 7 * pitch + (narrow ? 40 : 22), t, `${total} in the last year`,
    text(pad, 34, narrow ? '$ git log --since="1 year"' : '$ git log --since="1 year ago"', 'b', narrow ? 13 : 15) + months + cells(grid, pitch, pad, top, t.levels) +
    (narrow ? text(pad, top + 7 * pitch + 22, total, 'a b', 13) : text(W - pad, 34, total, 'a b', 15, ' text-anchor="end"')));
}
function project(f, t, w, h, big) {
  const pad = 20, max = Math.floor((w - 2 * pad) / 7.95), lines = wrap(f.text, max), url = Object.values(f.links)[0];
  let x = pad; const ty = h - 58;
  const tags = f.tags.map(g => { const tw = g.length * 7 + 14, out = `<rect x="${n(x)}" y="${ty}" width="${n(tw)}" height="21" rx="4" fill="${t.tile}"/>${text(x + 7, ty + 15, g, '', 11.5)}`; x += tw + 7; return out; }).join('');
  const foot = url ? (url.includes('github.com') ? 'View the code' : new URL(url).host) + ' ↗' : f.foot;
  return svg(w, h, t, f.name, `<rect x="${pad}" y="22" width="11" height="11" fill="${t.accent}"/>${text(pad + 20, 33, f.name, 'b', big ? 17 : 15)}${lines.map((l, i) => text(pad, 60 + i * 19, l, 'd', 13)).join('')}${tags}${text(pad, h - 15, foot, url ? 'a b' : 'd', 12)}`, '', big ? 0 : 10);
}
const heading = label => (t, narrow) => {
  const W = narrow ? 400 : 840, k = narrow ? 10 : 24, x = W - (narrow ? 18 : 24) - k * 10;
  return svg(W, 54, t, label, text(narrow ? 18 : 24, 33, `$ ls ${label}/`, 'b', narrow ? 13 : 15) + cells([Array.from({ length: k }, (_, i) => 1 + (i * 7 + 3) % 4)], 10, x, 23, t.levels));
};
function push(t, narrow) {
  const W = narrow ? 400 : 840, pad = narrow ? 18 : 24, k = narrow ? 24 : 52, p = (W - 2 * pad) / (k - 0.18);
  const bar = Array.from({ length: k }, (_, i) => `<rect class="p" style="animation-delay:${i * (narrow ? 90 : 42)}ms" x="${n(pad + i * p)}" y="48" width="${n(p * 0.82)}" height="18" fill="${t.levels[4]}"/>`).join('');
  return svg(W, 88, t, 'git push origin main', text(pad, 34, '$ git push origin main', 'b', narrow ? 13 : 15) + bar, '.p{animation:p 7s linear infinite}@keyframes p{0%{opacity:.14}3%{opacity:1}72%{opacity:1}76%,to{opacity:.14}}');
}
function button(label, icon) {
  return t => svg(410, 58, t, label, (icon ? `<path transform="translate(${205 - label.length * 4.6 - 16} 20) scale(.75)" fill="${t.accent}" d="${icon}"/>` : '') + text(205 + (icon ? 14 : 0), 34.5, label, 'b', 15, mid));
}
const files = {}, names = Object.keys(themes);
const wide = (name, draw) => names.forEach(th => [false, true].forEach(nr => { files[`${name}-${th}${nr ? '-narrow' : ''}`] = draw(themes[th], nr, th); }));
const fixed = (name, draw) => names.forEach(th => { files[`${name}-${th}`] = draw(themes[th]); });
wide('banner', banner); wide('timeline', timeline); wide('stack', stack); wide('activity', activity); wide('push', push);
wide('head-projects', heading('projects')); wide('head-university', heading('university'));
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const [lead, ...rest] = c.featured.map(f => ({ foot: 'Private code', ...f })), uni = c.university.map(f => ({ foot: 'Analog Electronics, Helwan National University', ...f }));
wide(slug(lead.name), (t, nr) => project(lead, t, nr ? 400 : 840, nr ? 214 : 158, true));
for (const f of [...rest, ...uni]) fixed(slug(f.name), t => project(f, t, 410, 178));
fixed('link-linkedin', button('LinkedIn', icons.LinkedIn)); fixed('link-seniors-trip', button('seniors-trip.com'));

mkdirSync(new URL('assets/', root), { recursive: true });
for (const f of readdirSync(new URL('assets/', root))) if (f.endsWith('.svg') && !files[f.slice(0, -4)]) unlinkSync(new URL(`assets/${f}`, root));
for (const [k, v] of Object.entries(files)) writeFileSync(new URL(`assets/${k}.svg`, root), v);

const link = (url, html) => url ? `<a href="${esc(url)}">${html}</a>` : html;
const full = (name, alt, url) => link(url, `<picture><source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="assets/${name}-dark-narrow.svg"><source media="(max-width: 600px)" srcset="assets/${name}-light-narrow.svg"><source media="(prefers-color-scheme: dark)" srcset="assets/${name}-dark.svg"><img src="assets/${name}-light.svg" width="100%" alt="${esc(alt)}"></picture>`);
// Fixed-width cards sit two to a row on a computer and stack on a phone.
const half = (name, alt, url) => link(url, `<picture><source media="(prefers-color-scheme: dark)" srcset="assets/${name}-dark.svg"><img src="assets/${name}-light.svg" width="410" alt="${esc(alt)}"></picture>`);
const card = f => half(slug(f.name), `${f.name}: ${f.text}`, Object.values(f.links)[0]);
const block = (...items) => `<p align="center">\n${items.join('\n')}\n</p>`;
writeFileSync(new URL('README.md', root), [
  block(full('banner', `Portrait of Mahmoud Mostafa beside the name in pixels. ${c.tagline.join(' ')}. ${c.study.join(' ')}. Cairo, Egypt.`)),
  block(full('timeline', `Latest commit per project: ${c.timeline.map(e => `${e.name}${e.text ? ` (${e.text})` : ''}, ${month(e.date)}`).join('; ')}`)),
  block(full('stack', `Tools I use: ${c.stack.join(', ')}`)),
  block(full('activity', `${data.total} contributions in the last year`)),
  block(full('head-projects', 'Projects')),
  block(full(slug(lead.name), `${lead.name}: ${lead.text}`, Object.values(lead.links)[0])),
  block(...rest.map(card)),
  block(full('head-university', 'University projects')),
  block(...uni.map(card)),
  block(half('link-linkedin', 'LinkedIn', c.linkedin), half('link-seniors-trip', 'seniors-trip.com', 'https://seniors-trip.com')),
  block(full('push', 'git push origin main')),
].join('\n\n') + '\n');
console.log(`Rendered ${Object.keys(files).length} cards and README.md`);
