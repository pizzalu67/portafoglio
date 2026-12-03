'use strict';
// Grafici SVG semplici, senza librerie esterne (funzionano offline).

function lineChart(points, opts = {}) {
  const W = 340, H = 150, P = { l: 6, r: 6, t: 10, b: 22 };
  if (!points.length) return '<p class="muted">Nessun dato</p>';
  const vals = points.map(p => p.value);
  let min = Math.min(...vals), max = Math.max(...vals);
  if (min === max) { min -= 1; max += 1; }
  const span = max - min; min -= span * 0.08; max += span * 0.08;
  const x = i => P.l + (W - P.l - P.r) * (points.length === 1 ? 0.5 : i / (points.length - 1));
  const y = v => P.t + (H - P.t - P.b) * (1 - (v - min) / (max - min));
  const line = points.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p.value).toFixed(1)).join(' ');
  const area = line + ` L${x(points.length - 1).toFixed(1)} ${H - P.b} L${x(0).toFixed(1)} ${H - P.b} Z`;
  const up = vals[vals.length - 1] >= vals[0];
  const col = opts.color || (up ? 'var(--green)' : 'var(--red)');
  const ticks = [0, Math.floor((points.length - 1) / 2), points.length - 1]
    .map((i, k) => `<text x="${x(i)}" y="${H - 6}" text-anchor="${['start', 'middle', 'end'][k]}" class="ax">${esc(fmtDate(points[i].date).replace(/ \d{4}$/, ''))}</text>`).join('');
  const zero = min < 0 && max > 0 ? `<line x1="${P.l}" x2="${W - P.r}" y1="${y(0)}" y2="${y(0)}" class="zero"/>` : '';
  const id = 'g' + Math.random().toString(36).slice(2, 7);
  return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="Andamento del saldo">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".35"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>
    ${zero}<path d="${area}" fill="url(#${id})"/><path d="${line}" fill="none" stroke="${col}" stroke-width="2.2" stroke-linejoin="round"/>
    <circle cx="${x(points.length - 1)}" cy="${y(vals[vals.length - 1])}" r="3.5" fill="${col}"/>${ticks}</svg>`;
}

function donutChart(items, centerTop, centerBottom) {
  const total = items.reduce((s, i) => s + i.value, 0);
  const R = 70, r = 48, C = 90;
  if (total <= 0) return `<svg viewBox="0 0 180 180" class="donut"><circle cx="${C}" cy="${C}" r="${(R + r) / 2}" fill="none" stroke="var(--line)" stroke-width="${R - r}"/><text x="90" y="95" text-anchor="middle" class="dc2">Nessuna spesa</text></svg>`;
  let a0 = -Math.PI / 2, paths = '';
  const gap = items.length > 1 ? 0.012 : 0;
  for (const it of items) {
    const frac = it.value / total;
    let a1 = a0 + frac * Math.PI * 2;
    if (frac >= 0.9999) {
      paths += `<circle cx="${C}" cy="${C}" r="${(R + r) / 2}" fill="none" stroke="${it.color}" stroke-width="${R - r}"/>`;
    } else {
      const s = a0 + gap, e = Math.max(a1 - gap, s + 0.001), large = e - s > Math.PI ? 1 : 0;
      const p = (rad, a) => (C + rad * Math.cos(a)).toFixed(2) + ' ' + (C + rad * Math.sin(a)).toFixed(2);
      paths += `<path d="M${p(R, s)} A${R} ${R} 0 ${large} 1 ${p(R, e)} L${p(r, e)} A${r} ${r} 0 ${large} 0 ${p(r, s)} Z" fill="${it.color}"/>`;
    }
    a0 = a1;
  }
  return `<svg viewBox="0 0 180 180" class="donut" role="img" aria-label="Spese per categoria">${paths}
    <text x="90" y="86" text-anchor="middle" class="dc1">${esc(centerTop)}</text>
    <text x="90" y="106" text-anchor="middle" class="dc2">${esc(centerBottom)}</text></svg>`;
}

// Barre affiancate entrate/uscite per mese.
function barsChart(rows) {
  const W = 340, H = 160, P = { l: 4, r: 4, t: 14, b: 22 };
  const max = Math.max(1, ...rows.flatMap(r => [r.inc, r.exp]));
  const gw = (W - P.l - P.r) / rows.length, bw = Math.min(16, gw * 0.32);
  const h = v => (H - P.t - P.b) * v / max;
  let g = '';
  rows.forEach((r, i) => {
    const cx = P.l + gw * i + gw / 2;
    g += `<rect x="${cx - bw - 1}" y="${H - P.b - h(r.inc)}" width="${bw}" height="${h(r.inc)}" rx="3" fill="var(--green)"/>`;
    g += `<rect x="${cx + 1}" y="${H - P.b - h(r.exp)}" width="${bw}" height="${h(r.exp)}" rx="3" fill="var(--red)"/>`;
    g += `<text x="${cx}" y="${H - 6}" text-anchor="middle" class="ax">${esc(r.label)}</text>`;
  });
  return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="Entrate e uscite mensili">
    <line x1="${P.l}" x2="${W - P.r}" y1="${H - P.b}" y2="${H - P.b}" class="zero"/>${g}
    <text x="${W - P.r}" y="10" text-anchor="end" class="ax">max ${esc(moneyShort(max))}</text></svg>`;
}
