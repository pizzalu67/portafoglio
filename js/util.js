'use strict';
// Funzioni di utilità generiche (date, numeri, testo).

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const pad2 = n => String(n).padStart(2, '0');
function toISO(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
function parseISO(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
const todayStr = () => toISO(new Date());
function addDays(s, n) { const d = parseISO(s); d.setDate(d.getDate() + n); return toISO(d); }
function addMonths(s, n, dayWanted) {
  const d = parseISO(s);
  const day = dayWanted || d.getDate();
  const t = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
  t.setDate(Math.min(day, last));
  return toISO(t);
}
const monthStart = s => s.slice(0, 8) + '01';
function monthEnd(s) { const d = parseISO(s); return toISO(new Date(d.getFullYear(), d.getMonth() + 1, 0)); }
function daysBetween(a, b) { return Math.round((parseISO(b) - parseISO(a)) / 86400000); }

const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const MESI_BREVI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
const GIORNI = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];

function fmtDate(s) { const d = parseISO(s); return d.getDate() + ' ' + MESI_BREVI[d.getMonth()] + ' ' + d.getFullYear(); }
function fmtDayHeader(s) {
  const t = todayStr();
  if (s === t) return 'Oggi';
  if (s === addDays(t, -1)) return 'Ieri';
  const d = parseISO(s);
  return GIORNI[d.getDay()] + ' ' + d.getDate() + ' ' + MESI[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : '');
}
const fmtMonth = s => { const d = parseISO(s.length === 7 ? s + '-01' : s); return MESI[d.getMonth()] + ' ' + d.getFullYear(); };

const nfCache = {};
function money(v, cur) {
  cur = cur || (window.S ? S.settings.currency : 'EUR');
  if (!nfCache[cur]) {
    try { nfCache[cur] = new Intl.NumberFormat('it-IT', { style: 'currency', currency: cur, useGrouping: 'always' }); }
    catch { nfCache[cur] = { format: x => x.toFixed(2) + ' ' + cur }; }
  }
  return nfCache[cur].format(Math.abs(v) < 0.005 ? 0 : v);
}
function moneyShort(v) {
  const a = Math.abs(v);
  if (a >= 1e6) return (v / 1e6).toLocaleString('it-IT', { maximumFractionDigits: 1 }) + 'M';
  if (a >= 1e4) return Math.round(v / 1e3).toLocaleString('it-IT') + 'k';
  return Math.round(v).toLocaleString('it-IT', { useGrouping: 'always' });
}
const pct = v => (isFinite(v) ? Math.round(v * 100) : 0) + '%';

// Interpreta importi scritti all'italiana o all'inglese: "1.234,56", "1,234.56", "-12.3", "€ 5", "(12,00)".
function parseAmount(raw) {
  if (typeof raw === 'number') return raw;
  let s = String(raw ?? '').trim();
  if (!s) return NaN;
  let neg = false;
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  s = s.replace(/[^\d.,\-+]/g, '');
  if (s.includes('-')) neg = !neg;
  s = s.replace(/[+-]/g, '');
  const lc = s.lastIndexOf(','), ld = s.lastIndexOf('.');
  if (lc >= 0 && ld >= 0) {
    if (lc > ld) s = s.replace(/\./g, '').replace(',', '.');
    else s = s.replace(/,/g, '');
  } else if (lc >= 0) {
    const parts = s.split(',');
    if (parts.length > 2) s = s.replace(/,/g, '');
    else s = s.replace(',', '.');
  } else if (ld >= 0) {
    const parts = s.split('.');
    if (parts.length > 2) s = s.replace(/\./g, '');
  }
  const v = parseFloat(s);
  return isNaN(v) ? NaN : (neg ? -v : v);
}

const round2 = v => Math.round(v * 100) / 100;

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

function download(filename, content, type) {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

function readFileText(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => {
      let t = r.result;
      // Se il file non è UTF-8 valido (caratteri "�"), riprova come Windows-1252 (tipico di Excel/banche italiane)
      if (t.includes('�')) {
        const r2 = new FileReader();
        r2.onload = () => res(r2.result);
        r2.onerror = () => res(t);
        r2.readAsText(file, 'windows-1252');
      } else res(t);
    };
    r.onerror = rej;
    r.readAsText(file, 'utf-8');
  });
}
