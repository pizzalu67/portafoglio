'use strict';
// Lettura di file CSV esportati dalle banche e conversione in movimenti.

function detectDelimiter(text) {
  const lines = text.split(/\r?\n/).filter(l => l.trim()).slice(0, 10);
  let best = ',', bestScore = -1;
  for (const d of [',', ';', '\t', '|']) {
    const counts = lines.map(l => splitCSVLine(l, d).length);
    const score = counts.length && counts.every(c => c === counts[0]) ? counts[0] * 10 : Math.min(...counts);
    if (counts[0] > 1 && score > bestScore) { best = d; bestScore = score; }
  }
  return best;
}

function splitCSVLine(line, d) {
  const out = []; let cur = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) {
      if (ch === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; }
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === d) { out.push(cur); cur = ''; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

// Parser completo (gestisce a capo dentro le virgolette).
function parseCSV(text, d) {
  text = text.replace(/^﻿/, '');
  d = d || detectDelimiter(text);
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; }
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === d) { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cur); cur = '';
      if (row.some(c => c.trim() !== '')) rows.push(row.map(c => c.trim()));
      row = [];
    } else cur += ch;
  }
  row.push(cur);
  if (row.some(c => c.trim() !== '')) rows.push(row.map(c => c.trim()));
  return { delimiter: d, rows };
}

// Trova la riga di intestazione (alcune banche mettono righe informative in cima).
function findHeaderRow(rows) {
  const maxCols = Math.max(...rows.slice(0, 30).map(r => r.length));
  for (let i = 0; i < Math.min(rows.length, 30); i++) {
    const r = rows[i];
    if (r.length >= Math.min(3, maxCols) && r.filter(c => c && isNaN(parseAmount(c))).length >= Math.ceil(r.length * 0.6)) {
      const next = rows[i + 1];
      if (next && next.length >= r.length - 1) return i;
    }
  }
  return 0;
}

// Interpreta una data: AAAA-MM-GG, GG/MM/AAAA, GG-MM-AA, GG.MM.AAAA, numero seriale di Excel...
function parseDateAny(raw, order) {
  const s = String(raw || '').trim();
  if (!s) return null;
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return valid(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
  if (m) {
    let y = +m[3]; if (y < 100) y += 2000;
    return order === 'mdy' ? valid(y, +m[1], +m[2]) : valid(y, +m[2], +m[1]);
  }
  if (/^\d{5}(\.\d+)?$/.test(s)) { const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(+s) * 86400000); return toISO(new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); }
  const mesi = { gen: 1, feb: 2, mar: 3, apr: 4, mag: 5, giu: 6, lug: 7, ago: 8, set: 9, ott: 10, nov: 11, dic: 12, jan: 1, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, dec: 12 };
  m = s.toLowerCase().match(/^(\d{1,2})\s+([a-z]{3})[a-z]*\.?\s+(\d{4})/);
  if (m && mesi[m[2]]) return valid(+m[3], mesi[m[2]], +m[1]);
  return null;
  function valid(y, mo, d) {
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    return y + '-' + pad2(mo) + '-' + pad2(d);
  }
}

// Formati noti: se le intestazioni corrispondono, le colonne vengono scelte da sole.
const CSV_PRESETS = [
  { name: 'Revolut', match: ['type', 'started date', 'completed date', 'description', 'amount'],
    map: { date: 'completed date', date2: 'started date', desc: 'description', amount: 'amount', fee: 'fee', status: 'state', statusOk: 'completed', currency: 'currency' } },
  { name: 'PayPal', match: ['data', 'nome', 'lordo'],
    map: { date: 'data', desc: 'nome', amount: 'netto', amountFallback: 'lordo', status: 'stato', statusOk: 'completata', currency: 'valuta' } },
  { name: 'PayPal (EN)', match: ['date', 'name', 'gross'],
    map: { date: 'date', desc: 'name', amount: 'net', amountFallback: 'gross', status: 'status', statusOk: 'completed', currency: 'currency' } },
  { name: 'Wallet', match: ['account', 'category', 'currency', 'amount', 'date'],
    map: { date: 'date', desc: 'note', desc2: 'payee', amount: 'amount', category: 'category', account: 'account' } }
];

// Indovina il significato delle colonne anche per formati non noti.
function guessMapping(headers) {
  const H = headers.map(h => h.toLowerCase().trim());
  const idx = names => { for (const n of names) { const i = H.findIndex(h => h === n); if (i >= 0) return i; } for (const n of names) { const i = H.findIndex(h => h.includes(n)); if (i >= 0) return i; } return -1; };
  for (const p of CSV_PRESETS) {
    if (p.match.every(m => H.includes(m))) {
      const g = k => (p.map[k] ? H.indexOf(p.map[k]) : -1);
      let amount = g('amount'); if (amount < 0 && p.map.amountFallback) amount = H.indexOf(p.map.amountFallback);
      let desc = g('desc'); if (desc < 0) desc = g('desc2');
      return { preset: p.name, date: g('date') >= 0 ? g('date') : g('date2'), date2: g('date2'), desc, amount, debit: -1, credit: -1, fee: g('fee'),
        status: g('status'), statusOk: p.map.statusOk || '', currency: g('currency'), category: g('category') };
    }
  }
  return {
    preset: null,
    date: idx(['data contabile', 'data operazione', 'data valuta', 'data', 'date', 'fecha', 'booking date']),
    date2: -1,
    desc: idx(['descrizione', 'causale', 'description', 'concepto', 'dettagli', 'beneficiario', 'operazione', 'note']),
    amount: idx(['importo', 'amount', 'importe', 'valore', 'saldo movimento']),
    debit: idx(['uscite', 'addebiti', 'dare', 'debit', 'cargo']),
    credit: idx(['entrate', 'accrediti', 'avere', 'credit', 'abono']),
    fee: -1, status: -1, statusOk: '', currency: -1, category: idx(['categoria', 'category'])
  };
}

// Converte le righe del CSV in movimenti (senza ancora salvarli).
function buildImport(rows, headerIdx, map, accountId, opts = {}) {
  const acc = accById(accountId);
  const out = [], skipped = [];
  const existing = new Set(S.transactions.filter(t => t.accountId === accountId && t.importKey).map(t => t.importKey));
  const seenHere = {};
  for (let i = headerIdx + 1; i < rows.length; i++) {
    const r = rows[i];
    const get = c => (c >= 0 ? (r[c] ?? '') : '');
    if (map.status >= 0 && map.statusOk && get(map.status).toLowerCase() !== map.statusOk.toLowerCase()) { skipped.push({ row: i, reason: 'stato: ' + get(map.status) }); continue; }
    if (map.currency >= 0 && acc && get(map.currency) && get(map.currency).toUpperCase() !== acc.currency) { skipped.push({ row: i, reason: 'valuta ' + get(map.currency) }); continue; }
    let date = parseDateAny(get(map.date), opts.dateOrder);
    if (!date && map.date2 >= 0) date = parseDateAny(get(map.date2), opts.dateOrder);
    let amount;
    if (map.amount >= 0) amount = parseAmount(get(map.amount));
    else {
      const de = parseAmount(get(map.debit)), cr = parseAmount(get(map.credit));
      amount = (isNaN(cr) ? 0 : Math.abs(cr)) - (isNaN(de) ? 0 : Math.abs(de));
      if (isNaN(de) && isNaN(cr)) amount = NaN;
    }
    if (opts.invert) amount = -amount;
    if (map.fee >= 0) { const f = parseAmount(get(map.fee)); if (!isNaN(f) && f) amount -= Math.abs(f); }
    if (!date || isNaN(amount)) { skipped.push({ row: i, reason: 'data o importo non leggibili' }); continue; }
    if (Math.abs(amount) < 0.005) { skipped.push({ row: i, reason: 'importo zero' }); continue; }
    const desc = get(map.desc).replace(/\s+/g, ' ').trim();
    const baseKey = date + '|' + round2(amount).toFixed(2) + '|' + desc.toLowerCase();
    seenHere[baseKey] = (seenHere[baseKey] || 0) + 1;
    const key = baseKey + '|' + seenHere[baseKey];
    let categoryId = null;
    if (map.category >= 0) {
      const cn = get(map.category).toLowerCase();
      const c = S.categories.find(c => c.name.toLowerCase() === cn);
      if (c) categoryId = c.id;
    }
    if (!categoryId) categoryId = categorize(desc, amount);
    const cat = catById(categoryId);
    const tx = {
      id: uid(), type: amount < 0 ? 'expense' : 'income', amount: round2(Math.abs(amount)), accountId, categoryId,
      date, note: desc, importKey: key, imported: true
    };
    if (cat && cat.kind === 'income' && tx.type === 'expense') tx.categoryId = categorize('', -1);
    if (cat && cat.kind === 'expense' && tx.type === 'income') tx.categoryId = categorize('', 1);
    tx.duplicate = existing.has(key);
    out.push(tx);
  }
  return { txs: out, skipped };
}
