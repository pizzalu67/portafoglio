'use strict';
// Archivio dati: tutto è salvato nel localStorage di questo dispositivo/browser. Nessun server.

const STORAGE_KEY = 'portafoglio-v1';
const DATA_VERSION = 1;

const ACCOUNT_TYPES = {
  cash: { label: 'Contanti', icon: '💶' },
  bank: { label: 'Conto corrente', icon: '🏦' },
  card: { label: 'Carta di credito', icon: '💳' },
  savings: { label: 'Risparmio', icon: '🐷' },
  invest: { label: 'Investimenti', icon: '📈' },
  loan: { label: 'Crediti / da restituire', icon: '🤝' },
  other: { label: 'Altro', icon: '👛' }
};

const PALETTE = ['#f59e0b', '#ef4444', '#a855f7', '#8b5cf6', '#3b82f6', '#0ea5e9', '#14b8a6', '#22c55e',
  '#84cc16', '#f97316', '#ec4899', '#64748b', '#6366f1', '#10b981', '#eab308', '#dc2626'];

function defaultCategories() {
  const c = (name, icon, color, kind, extra) => Object.assign({ id: uid(), name, icon, color, kind }, extra || {});
  return [
    c('Spesa alimentare', '🛒', '#22c55e', 'expense'),
    c('Ristoranti e bar', '🍽️', '#f97316', 'expense'),
    c('Casa e affitto', '🏠', '#f59e0b', 'expense'),
    c('Bollette', '⚡', '#eab308', 'expense'),
    c('Trasporti', '🚌', '#0ea5e9', 'expense'),
    c('Auto e carburante', '⛽', '#a855f7', 'expense'),
    c('Shopping', '🛍️', '#38bdf8', 'expense'),
    c('Abbonamenti', '📺', '#6366f1', 'expense'),
    c('Telefono e internet', '📱', '#3b82f6', 'expense'),
    c('Salute', '💊', '#ef4444', 'expense'),
    c('Svago', '🎉', '#ec4899', 'expense'),
    c('Viaggi', '✈️', '#14b8a6', 'expense'),
    c('Regali', '🎁', '#f43f5e', 'expense'),
    c('Istruzione', '📚', '#8b5cf6', 'expense'),
    c('Commissioni e tasse', '🧾', '#64748b', 'expense'),
    c('Altre spese', '📦', '#94a3b8', 'expense'),
    c('Stipendio', '💼', '#10b981', 'income'),
    c('Rimborsi', '↩️', '#2dd4bf', 'income'),
    c('Interessi e dividendi', '📈', '#84cc16', 'income'),
    c('Altre entrate', '💰', '#4ade80', 'income'),
    c('Giroconto', '🔁', '#64748b', 'both', { noStats: true, system: 'transfer' })
  ];
}

function defaultRules(categories) {
  const id = n => (categories.find(c => c.name === n) || {}).id;
  const R = [
    ['top-up', 'Giroconto'], ['ricarica revolut', 'Giroconto'], ['exchanged to', 'Giroconto'],
    ['esselunga', 'Spesa alimentare'], ['conad', 'Spesa alimentare'], ['lidl', 'Spesa alimentare'], ['coop', 'Spesa alimentare'],
    ['carrefour', 'Spesa alimentare'], ['eurospin', 'Spesa alimentare'], ['pam ', 'Spesa alimentare'], ['aldi', 'Spesa alimentare'],
    ['mcdonald', 'Ristoranti e bar'], ['ristorante', 'Ristoranti e bar'], ['pizzeria', 'Ristoranti e bar'], ['bar ', 'Ristoranti e bar'],
    ['glovo', 'Ristoranti e bar'], ['deliveroo', 'Ristoranti e bar'], ['just eat', 'Ristoranti e bar'],
    ['netflix', 'Abbonamenti'], ['spotify', 'Abbonamenti'], ['disney', 'Abbonamenti'], ['dazn', 'Abbonamenti'], ['prime video', 'Abbonamenti'],
    ['amazon', 'Shopping'], ['zalando', 'Shopping'], ['ikea', 'Shopping'],
    ['trenitalia', 'Trasporti'], ['italo', 'Trasporti'], ['uber', 'Trasporti'], ['atm ', 'Trasporti'], ['autostrade', 'Auto e carburante'],
    ['eni ', 'Auto e carburante'], ['q8', 'Auto e carburante'], ['esso', 'Auto e carburante'], ['tamoil', 'Auto e carburante'],
    ['farmacia', 'Salute'], ['ryanair', 'Viaggi'], ['booking', 'Viaggi'], ['airbnb', 'Viaggi'],
    ['tim ', 'Telefono e internet'], ['vodafone', 'Telefono e internet'], ['iliad', 'Telefono e internet'], ['fastweb', 'Telefono e internet'],
    ['enel', 'Bollette'], ['a2a', 'Bollette'], ['hera', 'Bollette'], ['stipendio', 'Stipendio'], ['salary', 'Stipendio'],
    ['canone', 'Commissioni e tasse'], ['commissione', 'Commissioni e tasse']
  ];
  return R.filter(([, c]) => id(c)).map(([k, c]) => ({ id: uid(), keyword: k, categoryId: id(c) }));
}

function emptyState() {
  const categories = defaultCategories();
  return {
    version: DATA_VERSION,
    settings: { currency: 'EUR', pinHash: null, pinSalt: null, lockMinutes: 1, lastBackup: null, onboarded: false },
    accounts: [], categories, transactions: [], budgets: [], goals: [], recurring: [],
    rules: defaultRules(categories), importMaps: {}
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyState();
    const s = JSON.parse(raw);
    return migrate(s);
  } catch (e) {
    console.error(e);
    alert('Impossibile leggere i dati salvati. Se hai un backup puoi ripristinarlo da Altro → Backup.');
    return emptyState();
  }
}

function migrate(s) {
  const base = emptyState();
  for (const k of Object.keys(base)) if (s[k] === undefined) s[k] = base[k];
  s.settings = Object.assign(base.settings, s.settings);
  if (!s.categories.some(c => c.system === 'transfer')) s.categories.push(defaultCategories().find(c => c.system === 'transfer'));
  s.version = DATA_VERSION;
  return s;
}

let S = loadState();
window.S = S;

function saveState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(S)); }
  catch (e) { alert('Salvataggio non riuscito (memoria piena?). Esporta un backup.'); console.error(e); }
}
function replaceState(s) { S = migrate(s); window.S = S; saveState(); }

// ---------- Ricerche ----------
const accById = id => S.accounts.find(a => a.id === id);
const catById = id => S.categories.find(c => c.id === id);
const transferCat = () => S.categories.find(c => c.system === 'transfer');
const activeAccounts = () => S.accounts.filter(a => !a.archived).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

// Tasso di cambio: quanti euro (valuta principale) vale 1 unità della valuta del conto.
function rateOf(acc) { return !acc || acc.currency === S.settings.currency ? 1 : (Number(acc.rate) || 1); }

// Effetto di un movimento sul saldo di un conto (nella valuta del conto).
function txEffect(t, accId) {
  let v = 0;
  if (t.type === 'expense' && t.accountId === accId) v -= t.amount;
  else if (t.type === 'income' && t.accountId === accId) v += t.amount;
  else if (t.type === 'adjust' && t.accountId === accId) v += t.amount;
  else if (t.type === 'transfer') {
    if (t.accountId === accId) v -= t.amount;
    if (t.toAccountId === accId) v += (t.toAmount ?? t.amount);
  }
  return v;
}

function accountBalance(acc, upto) {
  let b = Number(acc.initial) || 0;
  for (const t of S.transactions) {
    if (upto && t.date > upto) continue;
    b += txEffect(t, acc.id);
  }
  return round2(b);
}

function totalBalance(upto) {
  return activeAccounts().filter(a => !a.excluded).reduce((s, a) => s + accountBalance(a, upto) * rateOf(a), 0);
}

// Valore di un movimento nella valuta principale, con segno per le statistiche (uscite negative).
function txBase(t) { return t.amount * rateOf(accById(t.accountId)); }
function isStat(t) {
  if (t.type !== 'expense' && t.type !== 'income') return false;
  const c = catById(t.categoryId);
  return !(c && c.noStats);
}

// Andamento del patrimonio giorno per giorno.
function balanceSeries(from, to) {
  const accs = activeAccounts().filter(a => !a.excluded);
  const ids = new Set(accs.map(a => a.id));
  let start = accs.reduce((s, a) => s + (Number(a.initial) || 0) * rateOf(a), 0);
  const deltas = {};
  for (const t of S.transactions) {
    let d = 0;
    for (const id of [t.accountId, t.toAccountId]) {
      if (id && ids.has(id)) d += txEffect(t, id) * rateOf(accById(id));
    }
    if (t.toAccountId === t.accountId) d = 0;
    if (!d) continue;
    if (t.date < from) start += d;
    else deltas[t.date] = (deltas[t.date] || 0) + d;
  }
  const out = [];
  let cur = start;
  for (let day = from; day <= to; day = addDays(day, 1)) {
    cur += deltas[day] || 0;
    out.push({ date: day, value: round2(cur) });
  }
  return out;
}

function sumStats(from, to, kind) {
  let s = 0;
  for (const t of S.transactions) {
    if (t.date < from || t.date > to || t.type !== kind || !isStat(t)) continue;
    s += txBase(t);
  }
  return s;
}

function expensesByCategory(from, to) {
  const m = {};
  for (const t of S.transactions) {
    if (t.date < from || t.date > to || t.type !== 'expense' || !isStat(t)) continue;
    m[t.categoryId] = (m[t.categoryId] || 0) + txBase(t);
  }
  return Object.entries(m).map(([id, v]) => ({ cat: catById(id) || { name: 'Senza categoria', icon: '❔', color: '#64748b' }, id, value: v }))
    .sort((a, b) => b.value - a.value);
}

function budgetSpent(b, from, to) {
  let s = 0;
  for (const t of S.transactions) {
    if (t.date < from || t.date > to || t.type !== 'expense' || !isStat(t)) continue;
    if (b.categoryId && t.categoryId !== b.categoryId) continue;
    s += txBase(t);
  }
  return s;
}

// Stato di un budget nel mese corrente, con previsione a fine mese.
function budgetStatus(b) {
  const t = todayStr(), from = monthStart(t), to = monthEnd(t);
  const spent = budgetSpent(b, from, to);
  const day = parseISO(t).getDate(), days = parseISO(to).getDate();
  // Le spese ricorrenti ancora da pagare nel mese contano nella previsione.
  let plannedLeft = 0;
  for (const r of S.recurring) {
    if (r.type !== 'expense' || (b.categoryId && r.categoryId !== b.categoryId)) continue;
    for (const d of occurrences(r, addDays(t, 1), to)) plannedLeft += r.amount * rateOf(accById(r.accountId));
  }
  const projected = day >= 5 ? spent / day * days : spent + plannedLeft;
  const forecast = Math.max(projected, spent + plannedLeft);
  return { spent, limit: b.limit, ratio: b.limit ? spent / b.limit : 0, forecast, left: b.limit - spent };
}

// ---------- Pagamenti ricorrenti ----------
function nextDate(r, d) {
  const n = Number(r.every) || 1;
  if (r.freq === 'day') return addDays(d, n);
  if (r.freq === 'week') return addDays(d, 7 * n);
  if (r.freq === 'year') return addMonths(d, 12 * n, r.dayOfMonth);
  return addMonths(d, n, r.dayOfMonth);
}
function occurrences(r, from, to) {
  const out = [];
  let d = r.next, guard = 0;
  while (d && d <= to && guard++ < 1000) {
    if (r.until && d > r.until) break;
    if (d >= from) out.push(d);
    d = nextDate(r, d);
  }
  return out;
}
function recurringToTx(r, date) {
  return {
    id: uid(), type: r.type, amount: r.amount, accountId: r.accountId, toAccountId: r.type === 'transfer' ? r.toAccountId : undefined,
    categoryId: r.type === 'transfer' ? transferCat().id : r.categoryId, date, note: r.name, recurringId: r.id
  };
}
// Registra un'occorrenza e sposta la scadenza alla successiva.
function payRecurring(r) {
  S.transactions.push(recurringToTx(r, r.next));
  r.next = nextDate(r, r.next);
  if (r.until && r.next > r.until) r.done = true;
}
// All'apertura registra da solo i pagamenti "automatici" scaduti.
function runAutoRecurring() {
  const t = todayStr();
  let n = 0;
  for (const r of S.recurring) {
    if (!r.auto || r.done) continue;
    let guard = 0;
    while (!r.done && r.next <= t && guard++ < 400) { payRecurring(r); n++; }
  }
  if (n) saveState();
  return n;
}

// ---------- Regole di categorizzazione ----------
function categorize(text, sign) {
  const low = String(text || '').toLowerCase();
  let found = null;
  for (const r of S.rules) {
    if (r.keyword && low.includes(r.keyword.toLowerCase())) found = r.categoryId;
  }
  if (found && catById(found)) return found;
  const fallback = S.categories.find(c => c.name === (sign < 0 ? 'Altre spese' : 'Altre entrate'))
    || S.categories.find(c => c.kind === (sign < 0 ? 'expense' : 'income'));
  return fallback ? fallback.id : null;
}

// ---------- Dati di esempio ----------
function demoState() {
  const s = emptyState();
  s.settings.onboarded = true;
  s.settings.demo = true;
  const cat = n => s.categories.find(c => c.name === n).id;
  const acc = (name, type, color, initial) => { const a = { id: uid(), name, type, color, initial, currency: 'EUR', order: s.accounts.length }; s.accounts.push(a); return a.id; };
  const cash = acc('Contanti', 'cash', '#f59e0b', 750);
  const bank = acc('Conto corrente', 'bank', '#3b82f6', 2400);
  const rev = acc('Revolut', 'bank', '#a855f7', 300);
  const inv = acc('Investimenti', 'invest', '#ef4444', 5000);
  const t = todayStr();
  let seed = 7;
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const add = (date, type, amount, accountId, c, note) => s.transactions.push({ id: uid(), type, amount: round2(amount), accountId, categoryId: cat(c), date, note });
  for (let m = 5; m >= 0; m--) {
    const ms = addMonths(monthStart(t), -m);
    const d = n => { const x = addDays(ms, n); return x <= t ? x : null; };
    const put = (n, ...a) => { const x = d(n); if (x) add(x, ...a); };
    put(0, 'income', 1850, bank, 'Stipendio', 'Stipendio');
    put(2, 'expense', 650, bank, 'Casa e affitto', 'Affitto');
    put(4, 'expense', 60 + rnd() * 40, bank, 'Bollette', 'Luce e gas');
    put(5, 'expense', 13.99, rev, 'Abbonamenti', 'Netflix');
    put(9, 'expense', 9.99, rev, 'Telefono e internet', 'Ricarica telefono');
    for (let k = 0; k < 7; k++) put(1 + k * 4, 'expense', 25 + rnd() * 50, rev, 'Spesa alimentare', ['Esselunga', 'Conad', 'Lidl'][k % 3]);
    for (let k = 0; k < 4; k++) put(3 + k * 7, 'expense', 12 + rnd() * 35, rev, 'Ristoranti e bar', 'Pizzeria');
    put(12, 'expense', 50 + rnd() * 20, cash, 'Auto e carburante', 'Benzina');
    put(17, 'expense', 20 + rnd() * 80, rev, 'Shopping', 'Amazon');
    put(21, 'expense', 15 + rnd() * 30, cash, 'Svago', 'Cinema');
    const x = d(10); if (x) s.transactions.push({ id: uid(), type: 'transfer', amount: 550, accountId: bank, toAccountId: rev, categoryId: s.categories.find(c => c.system === 'transfer').id, date: x, note: 'Ricarica Revolut' });
  }
  s.budgets.push({ id: uid(), categoryId: cat('Spesa alimentare'), limit: 320 });
  s.budgets.push({ id: uid(), categoryId: cat('Ristoranti e bar'), limit: 120 });
  s.budgets.push({ id: uid(), categoryId: null, limit: 1500 });
  s.goals.push({ id: uid(), name: 'Fondo emergenze', target: 5000, accountId: null, saved: 1800, deadline: addMonths(t, 10), color: '#14b8a6' });
  const nextDay = day => { let x = monthStart(t).slice(0, 8) + pad2(day); if (x <= t) x = addMonths(x, 1, day); return x; };
  s.recurring.push({ id: uid(), name: 'Affitto', type: 'expense', amount: 650, accountId: bank, categoryId: cat('Casa e affitto'), freq: 'month', every: 1, next: nextDay(3), dayOfMonth: 3, auto: false });
  s.recurring.push({ id: uid(), name: 'Netflix', type: 'expense', amount: 13.99, accountId: rev, categoryId: cat('Abbonamenti'), freq: 'month', every: 1, next: nextDay(6), dayOfMonth: 6, auto: false });
  s.recurring.push({ id: uid(), name: 'Stipendio', type: 'income', amount: 1850, accountId: bank, categoryId: cat('Stipendio'), freq: 'month', every: 1, next: nextDay(1), dayOfMonth: 1, auto: true });
  return s;
}
