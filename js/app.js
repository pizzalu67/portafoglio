'use strict';
// Interfaccia dell'app: schermate, moduli e navigazione.

const ui = { tab: 'home', trend: 30, donut: '30', filters: { q: '', acc: '', cat: '', month: '' }, recLimit: 150 };

// ---------- Infrastruttura UI ----------
function toast(msg, ms = 2600) {
  const t = $('#toast');
  t.innerHTML = esc(msg); t.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(() => (t.hidden = true), ms);
}

function openSheet(title, body, onMount) {
  const root = $('#sheetRoot');
  const wrap = document.createElement('div');
  wrap.className = 'sheet-wrap';
  wrap.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="sheet-head"><h2>${esc(title)}</h2><button class="icon-btn" data-close aria-label="Chiudi">✕</button></div>
    <div class="sheet-body">${body}</div></div>`;
  root.appendChild(wrap);
  document.body.classList.add('noscroll');
  wrap.addEventListener('click', e => { if (e.target === wrap || e.target.closest('[data-close]')) closeSheet(wrap); });
  requestAnimationFrame(() => wrap.classList.add('open'));
  if (onMount) onMount(wrap.querySelector('.sheet-body'), wrap);
  history.pushState({ sheet: true }, '');
  return wrap;
}
function closeSheet(wrap, fromPop) {
  wrap = wrap || $('#sheetRoot').lastElementChild;
  if (!wrap) return;
  wrap.remove();
  if (!$('#sheetRoot').children.length) document.body.classList.remove('noscroll');
  if (!fromPop && history.state && history.state.sheet) history.back();
}
// Il tasto "indietro" di Android chiude il pannello aperto invece di uscire dall'app.
window.addEventListener('popstate', () => { const w = $('#sheetRoot').lastElementChild; if (w) closeSheet(w, true); });

function commit(msg) { saveState(); render(); if (msg) toast(msg); }

function setTab(tab) {
  ui.tab = tab;
  $$('.tabbar button').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  window.scrollTo(0, 0);
  render();
}

function accOptions(sel, allowEmpty, excludeId) {
  return (allowEmpty ? `<option value="">${esc(allowEmpty)}</option>` : '') +
    activeAccounts().filter(a => a.id !== excludeId).map(a => `<option value="${a.id}" ${a.id === sel ? 'selected' : ''}>${esc(a.name)}${a.currency !== S.settings.currency ? ' (' + esc(a.currency) + ')' : ''}</option>`).join('');
}
function catOptions(sel, kind, allowEmpty) {
  const list = S.categories.filter(c => !kind || c.kind === kind || c.kind === 'both');
  return (allowEmpty ? `<option value="">${esc(allowEmpty)}</option>` : '') +
    list.map(c => `<option value="${c.id}" ${c.id === sel ? 'selected' : ''}>${esc(c.icon)} ${esc(c.name)}</option>`).join('');
}
function colorPicker(name, sel) {
  return `<div class="swatches">${PALETTE.map(c => `<label class="sw" style="--c:${c}"><input type="radio" name="${name}" value="${c}" ${c === sel ? 'checked' : ''}><span></span></label>`).join('')}</div>`;
}
const accName = id => (accById(id) || { name: '—' }).name;
const accIcon = a => (ACCOUNT_TYPES[a.type] || ACCOUNT_TYPES.other).icon;

function txRow(t) {
  const c = catById(t.categoryId) || { icon: '❔', color: '#64748b', name: 'Senza categoria' };
  const a = accById(t.accountId);
  const cur = a ? a.currency : S.settings.currency;
  let amount, cls, sub = esc(accName(t.accountId));
  if (t.type === 'transfer') { amount = money(-t.amount, cur); cls = 'neutral'; sub += ' → ' + esc(accName(t.toAccountId)); }
  else if (t.type === 'expense') { amount = money(-t.amount, cur); cls = 'neg'; }
  else if (t.type === 'adjust') { amount = money(t.amount, cur); cls = 'neutral'; }
  else { amount = money(t.amount, cur); cls = 'pos'; }
  const title = t.type === 'adjust' ? 'Correzione saldo' : t.type === 'transfer' ? (t.note || 'Trasferimento') : c.name;
  const note = t.type === 'transfer' || t.type === 'adjust' ? '' : (t.note || '');
  return `<button class="tx" data-tx="${t.id}">
    <span class="cat-ic" style="--c:${c.color}">${t.type === 'transfer' ? '🔁' : t.type === 'adjust' ? '⚖️' : esc(c.icon)}</span>
    <span class="tx-main"><b>${esc(title)}</b><small>${sub}${note ? ' · ' + esc(note) : ''}</small></span>
    <span class="tx-amt ${cls}">${amount}${t.recurringId ? '<small>ricorrente</small>' : ''}</span></button>`;
}
function bindTxRows(root) { $$('[data-tx]', root).forEach(b => b.onclick = () => txForm(S.transactions.find(t => t.id === b.dataset.tx))); }

// ---------- Schermate ----------
function render() {
  const v = $('#view');
  $('#fab').hidden = !S.settings.onboarded || ui.tab === 'more';
  $('.tabbar').hidden = !S.settings.onboarded;
  $('#topActions').innerHTML = '';
  if (!S.settings.onboarded) { $('#title').textContent = 'Benvenuto'; v.innerHTML = viewWelcome(); bindWelcome(v); return; }
  const titles = { home: 'Portafoglio', records: 'Movimenti', planned: 'Pianificati', budgets: 'Budget e obiettivi', more: 'Altro' };
  $('#title').textContent = titles[ui.tab];
  ({ home: viewHome, records: viewRecords, planned: viewPlanned, budgets: viewBudgets, more: viewMore })[ui.tab](v);
}

// ----- Benvenuto -----
const SUGGESTED = [
  ['Contanti', 'cash'], ['Revolut', 'bank'], ['BBVA', 'bank'], ['ING', 'bank'], ['Buddy', 'bank'],
  ['PayPal', 'other'], ['XTB', 'invest'], ['Robin', 'invest'], ['Da restituire', 'loan']
];
function viewWelcome() {
  return `<section class="card">
    <h2>Il tuo portafoglio personale</h2>
    <p>Tieni sotto controllo conti, spese, budget e pagamenti ricorrenti.</p>
    <p class="privacy">🔒 <b>I dati restano solo su questo telefono.</b> Non vengono inviati a nessun server. Ricordati di esportare ogni tanto un backup (Altro → Backup).</p>
  </section>
  <section class="card">
    <h3>Scegli i tuoi conti</h3>
    <p class="muted">Indica il saldo attuale di ciascuno. Potrai modificarli, aggiungerne altri o eliminarli in qualsiasi momento.</p>
    <div class="onb-list">${SUGGESTED.map(([n, t], i) => `<label class="onb-row">
      <input type="checkbox" data-i="${i}" checked><span>${ACCOUNT_TYPES[t].icon} ${esc(n)}</span>
      <input type="text" inputmode="decimal" placeholder="0,00" data-bal="${i}" aria-label="Saldo ${esc(n)}"></label>`).join('')}</div>
    <button class="btn primary block" id="onbCreate">Inizia</button>
  </section>
  <section class="card">
    <button class="btn block" id="onbDemo">Prova prima con dati di esempio</button>
    <button class="btn block ghost" id="onbRestore">Ripristina da un backup</button>
  </section>`;
}
function bindWelcome(v) {
  $('#onbCreate', v).onclick = () => {
    SUGGESTED.forEach(([n, t], i) => {
      if (!$(`[data-i="${i}"]`, v).checked) return;
      const bal = parseAmount($(`[data-bal="${i}"]`, v).value);
      S.accounts.push({ id: uid(), name: n, type: t, color: PALETTE[(i * 3) % PALETTE.length], initial: isNaN(bal) ? 0 : bal, currency: S.settings.currency, order: S.accounts.length });
    });
    S.settings.onboarded = true;
    requestPersist();
    commit('Conti creati. Tocca + per aggiungere un movimento.');
  };
  $('#onbDemo', v).onclick = () => { replaceState(demoState()); render(); toast('Dati di esempio caricati'); };
  $('#onbRestore', v).onclick = restoreBackup;
}

// ----- Home -----
function viewHome(v) {
  const t = todayStr();
  const accs = activeAccounts();
  const total = totalBalance();
  const alerts = homeAlerts();
  const trendFrom = ui.trend === 'year' ? addMonths(t, -12) : addDays(t, -(ui.trend - 1));
  const series = balanceSeries(trendFrom, t);
  const delta = series.length ? series[series.length - 1].value - series[0].value : 0;

  const dFrom = ui.donut === 'month' ? monthStart(t) : addDays(t, -29);
  const len = daysBetween(dFrom, t) + 1;
  const prevTo = addDays(dFrom, -1), prevFrom = ui.donut === 'month' ? monthStart(prevTo) : addDays(prevTo, -29);
  const prevToCmp = ui.donut === 'month' ? addDays(prevFrom, len - 1) : prevTo;
  const cats = expensesByCategory(dFrom, t);
  const spent = cats.reduce((s, c) => s + c.value, 0);
  const prevSpent = sumStats(prevFrom, prevToCmp, 'expense');
  const change = prevSpent ? (spent - prevSpent) / prevSpent : null;
  const top = cats.slice(0, 7), rest = cats.slice(7).reduce((s, c) => s + c.value, 0);
  const donutItems = top.map(c => ({ value: c.value, color: c.cat.color }));
  if (rest > 0) donutItems.push({ value: rest, color: '#475569' });

  const months = [];
  for (let i = 5; i >= 0; i--) {
    const ms = addMonths(monthStart(t), -i), me = monthEnd(ms);
    months.push({ label: MESI_BREVI[parseISO(ms).getMonth()], inc: sumStats(ms, me, 'income'), exp: sumStats(ms, me, 'expense') });
  }
  const upcoming = S.recurring.filter(r => !r.done).flatMap(r => occurrences(r, t, addDays(t, 30)).map(d => ({ r, d }))).sort((a, b) => a.d.localeCompare(b.d));
  const upSum = upcoming.reduce((s, u) => s + (u.r.type === 'income' ? 1 : u.r.type === 'expense' ? -1 : 0) * u.r.amount * rateOf(accById(u.r.accountId)), 0);
  const last = [...S.transactions].sort((a, b) => b.date.localeCompare(a.date) || (b.id > a.id ? 1 : -1)).slice(0, 5);

  v.innerHTML = `
  ${S.settings.demo ? `<div class="banner info">Stai guardando <b>dati di esempio</b>. <button class="link" id="endDemo">Cancellali e inizia</button></div>` : ''}
  ${alerts.map(a => `<div class="banner ${a.level}">${a.html}</div>`).join('')}
  <section class="card total">
    <small>Patrimonio totale</small>
    <div class="big ${total < 0 ? 'neg' : ''}">${money(total)}</div>
  </section>
  <section class="acc-grid">
    ${accs.map(a => { const b = accountBalance(a); return `<button class="acc" style="--c:${a.color}" data-acc="${a.id}">
      <span class="acc-name">${accIcon(a)} ${esc(a.name)}</span><span class="acc-bal">${money(b, a.currency)}</span>${a.excluded ? '<small>escluso dal totale</small>' : ''}</button>`; }).join('')}
    <button class="acc add" id="addAcc">+ Aggiungi conto</button>
  </section>
  <section class="card">
    <div class="card-head"><h3>Andamento saldo</h3><div class="chips" data-set="trend">
      ${[[30, '30g'], [90, '90g'], ['year', '1 anno']].map(([k, l]) => `<button class="chip ${ui.trend === k ? 'on' : ''}" data-v="${k}">${l}</button>`).join('')}</div></div>
    <div class="kpi"><span class="${delta >= 0 ? 'pos' : 'neg'}">${delta >= 0 ? '+' : ''}${money(delta)}</span> <small class="muted">nel periodo</small></div>
    ${lineChart(series)}
  </section>
  <section class="card">
    <div class="card-head"><h3>Dove vanno i soldi</h3><div class="chips" data-set="donut">
      ${[['30', 'Ultimi 30g'], ['month', 'Questo mese']].map(([k, l]) => `<button class="chip ${ui.donut === k ? 'on' : ''}" data-v="${k}">${l}</button>`).join('')}</div></div>
    <div class="kpi">${money(spent)} ${change === null ? '' : `<span class="${change <= 0 ? 'pos' : 'neg'}">${change > 0 ? '+' : ''}${pct(change)}</span> <small class="muted">vs periodo precedente</small>`}</div>
    <div class="donut-wrap">${donutChart(donutItems, top[0] ? top[0].cat.name : '', top[0] ? pct(top[0].value / spent) : '')}</div>
    <div class="legend">${top.map(c => `<div class="lg-row"><i style="background:${c.cat.color}"></i><span>${esc(c.cat.icon)} ${esc(c.cat.name)}</span><b>${money(c.value)}</b><small>${pct(c.value / spent)}</small></div>`).join('')}
      ${rest > 0 ? `<div class="lg-row"><i style="background:#475569"></i><span>Altre categorie</span><b>${money(rest)}</b><small>${pct(rest / spent)}</small></div>` : ''}</div>
  </section>
  <section class="card">
    <h3>Entrate e uscite</h3>
    <div class="legend-inline"><span><i style="background:var(--green)"></i>Entrate</span><span><i style="background:var(--red)"></i>Uscite</span></div>
    ${barsChart(months)}
    <div class="flow">${months.slice(-1).map(m => `<span>Questo mese: <b class="pos">${money(m.inc)}</b> · <b class="neg">${money(-m.exp)}</b> · netto <b>${money(m.inc - m.exp)}</b></span>`).join('')}</div>
  </section>
  <section class="card">
    <div class="card-head"><h3>In arrivo (30 giorni)</h3><button class="link" data-goto="planned">Tutti</button></div>
    ${upcoming.length ? `<div class="list">${upcoming.slice(0, 5).map(u => `<div class="row"><span>${esc(fmtDate(u.d))}</span><span class="grow">${esc(u.r.name)}</span><b class="${u.r.type === 'income' ? 'pos' : u.r.type === 'expense' ? 'neg' : ''}">${money((u.r.type === 'expense' ? -1 : 1) * u.r.amount, (accById(u.r.accountId) || {}).currency)}</b></div>`).join('')}</div>
      <p class="muted small">Effetto previsto sul saldo: <b>${money(upSum)}</b> → saldo stimato ${money(total + upSum)}</p>` : '<p class="muted">Nessun pagamento pianificato. Aggiungili in «Pianificati».</p>'}
  </section>
  <section class="card">
    <div class="card-head"><h3>Ultimi movimenti</h3><button class="link" data-goto="records">Tutti</button></div>
    ${last.length ? `<div class="txs">${last.map(txRow).join('')}</div>` : '<p class="muted">Ancora nessun movimento. Tocca + per aggiungerne uno o importa un CSV da Altro.</p>'}
  </section>`;

  $$('[data-acc]', v).forEach(b => b.onclick = () => { ui.filters = { q: '', acc: b.dataset.acc, cat: '', month: '' }; setTab('records'); });
  $('#addAcc', v).onclick = () => accountForm();
  $$('[data-set] .chip', v).forEach(b => b.onclick = () => {
    const k = b.parentElement.dataset.set; const val = b.dataset.v;
    ui[k] = /^\d+$/.test(val) && k === 'trend' ? Number(val) : val; render();
  });
  $$('[data-goto]', v).forEach(b => b.onclick = () => setTab(b.dataset.goto));
  $$('[data-alert-tab]', v).forEach(b => b.onclick = () => setTab(b.dataset.alertTab));
  $$('[data-backup]', v).forEach(b => b.onclick = exportBackup);
  const ed = $('#endDemo', v); if (ed) ed.onclick = () => { if (confirm('Cancellare i dati di esempio e iniziare da zero?')) { replaceState(emptyState()); render(); } };
  bindTxRows(v);
}

function homeAlerts() {
  const out = [];
  for (const b of S.budgets) {
    const st = budgetStatus(b);
    const name = b.categoryId ? (catById(b.categoryId) || {}).name : 'Spese totali';
    if (st.ratio >= 1) out.push({ level: 'danger', html: `⛔ Budget <b>${esc(name)}</b> superato: ${money(st.spent)} su ${money(st.limit)}. <button class="link" data-alert-tab="budgets">Dettagli</button>` });
    else if (st.forecast > st.limit * 1.02) out.push({ level: 'warn', html: `⚠️ Di questo passo supererai il budget <b>${esc(name)}</b>: previsti ${money(st.forecast)} su ${money(st.limit)}. <button class="link" data-alert-tab="budgets">Dettagli</button>` });
  }
  const due = S.recurring.filter(r => !r.done && !r.auto && r.next <= todayStr());
  if (due.length) out.push({ level: 'warn', html: `📅 ${due.length === 1 ? '1 pagamento pianificato è scaduto' : due.length + ' pagamenti pianificati sono scaduti'} e da registrare. <button class="link" data-alert-tab="planned">Apri</button>` });
  const lb = S.settings.lastBackup;
  if (!S.settings.demo && S.transactions.length >= 10 && (!lb || daysBetween(lb.slice(0, 10), todayStr()) > 30))
    out.push({ level: 'info', html: `💾 ${lb ? 'Ultimo backup oltre 30 giorni fa.' : 'Non hai ancora fatto un backup.'} <button class="link" data-backup>Esporta ora</button>` });
  return out;
}

// ----- Movimenti -----
function viewRecords(v) {
  const f = ui.filters;
  if (f.acc && !accById(f.acc)) f.acc = '';
  if (f.cat && !catById(f.cat)) f.cat = '';
  const months = [...new Set(S.transactions.map(t => t.date.slice(0, 7)))].sort().reverse();
  const q = f.q.trim().toLowerCase();
  let list = S.transactions.filter(t => {
    if (f.acc && t.accountId !== f.acc && t.toAccountId !== f.acc) return false;
    if (f.cat && t.categoryId !== f.cat) return false;
    if (f.month && t.date.slice(0, 7) !== f.month) return false;
    if (q) {
      const c = catById(t.categoryId);
      const hay = [t.note, c && c.name, accName(t.accountId), String(t.amount).replace('.', ',')].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  }).sort((a, b) => b.date.localeCompare(a.date) || (b.id > a.id ? 1 : -1));
  let inc = 0, exp = 0;
  for (const t of list) if (isStat(t)) { if (t.type === 'income') inc += txBase(t); else exp += txBase(t); }
  const shown = list.slice(0, ui.recLimit);
  let html = '', lastDay = '';
  for (const t of shown) {
    if (t.date !== lastDay) {
      const daySum = list.filter(x => x.date === t.date && isStat(x)).reduce((s, x) => s + (x.type === 'income' ? 1 : -1) * txBase(x), 0);
      html += `<div class="day-h"><span>${esc(fmtDayHeader(t.date))}</span><span>${money(daySum)}</span></div>`; lastDay = t.date;
    }
    html += txRow(t);
  }
  const accSel = f.acc ? accById(f.acc) : null;
  v.innerHTML = `
  <div class="filters">
    <input type="search" id="fq" placeholder="🔍 Cerca descrizione, categoria, importo" value="${esc(f.q)}">
    <div class="filter-row">
      <select id="facc">${accOptions(f.acc, 'Tutti i conti')}</select>
      <select id="fcat">${catOptions(f.cat, null, 'Tutte le categorie')}</select>
      <select id="fmonth"><option value="">Tutti i mesi</option>${months.map(m => `<option value="${m}" ${m === f.month ? 'selected' : ''}>${esc(fmtMonth(m))}</option>`).join('')}</select>
    </div>
  </div>
  ${accSel ? `<div class="card slim"><div class="row"><span class="grow"><b>${accIcon(accSel)} ${esc(accSel.name)}</b><small>Saldo ${money(accountBalance(accSel), accSel.currency)}</small></span><button class="btn small" id="editAccSel">Modifica conto</button></div></div>` : ''}
  <div class="summary"><span>${list.length} movimenti</span><span class="pos">+${money(inc)}</span><span class="neg">${money(-exp)}</span></div>
  <div class="txs">${html || '<p class="muted pad">Nessun movimento trovato.</p>'}</div>
  ${list.length > ui.recLimit ? `<button class="btn block" id="more">Mostra altri (${list.length - ui.recLimit})</button>` : ''}`;
  const upd = () => { ui.recLimit = 150; render(); };
  $('#fq', v).oninput = e => { f.q = e.target.value; clearTimeout(viewRecords._t); viewRecords._t = setTimeout(() => { upd(); const i = $('#fq'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 300); };
  $('#facc', v).onchange = e => { f.acc = e.target.value; upd(); };
  $('#fcat', v).onchange = e => { f.cat = e.target.value; upd(); };
  $('#fmonth', v).onchange = e => { f.month = e.target.value; upd(); };
  const m = $('#more', v); if (m) m.onclick = () => { ui.recLimit += 300; render(); };
  const ea = $('#editAccSel', v); if (ea) ea.onclick = () => accountForm(accSel);
  bindTxRows(v);
}

// ----- Pianificati -----
const FREQ = { day: 'giorni', week: 'settimane', month: 'mesi', year: 'anni' };
function freqLabel(r) {
  const n = Number(r.every) || 1;
  if (n === 1) return { day: 'Ogni giorno', week: 'Ogni settimana', month: 'Ogni mese', year: 'Ogni anno' }[r.freq];
  return `Ogni ${n} ${FREQ[r.freq]}`;
}
function viewPlanned(v) {
  const t = todayStr();
  const list = [...S.recurring].sort((a, b) => (a.done - b.done) || a.next.localeCompare(b.next));
  let monthly = 0;
  for (const r of S.recurring) {
    if (r.done || r.type === 'transfer') continue;
    const k = { day: 30.44, week: 4.345, month: 1, year: 1 / 12 }[r.freq] / (Number(r.every) || 1);
    monthly += (r.type === 'expense' ? -1 : 1) * r.amount * rateOf(accById(r.accountId)) * k;
  }
  v.innerHTML = `
  <section class="card slim"><p class="muted">Bollette, abbonamenti, affitto, stipendio… Inseriscili una volta e l'app ti ricorda le scadenze. Con «Registra in automatico» il movimento viene creato da solo alla data prevista.</p>
  <div class="kpi">Impatto medio mensile: <b class="${monthly < 0 ? 'neg' : 'pos'}">${money(monthly)}</b></div></section>
  <div class="list cards">
  ${list.map(r => {
    const late = !r.done && r.next <= t;
    const a = accById(r.accountId);
    const c = catById(r.categoryId) || { icon: '🔁', color: '#64748b' };
    return `<div class="plan ${r.done ? 'done' : ''}">
      <span class="cat-ic" style="--c:${c.color}">${r.type === 'transfer' ? '🔁' : esc(c.icon)}</span>
      <div class="grow" data-edit-rec="${r.id}"><b>${esc(r.name)}</b><small>${esc(freqLabel(r))} · ${esc(a ? a.name : '—')}${r.auto ? ' · automatico' : ''}</small>
        <small class="${late ? 'neg' : ''}">${r.done ? 'Terminato' : (late ? 'Scaduto il ' : 'Prossimo: ') + esc(fmtDate(r.next))}</small></div>
      <div class="right"><b class="${r.type === 'expense' ? 'neg' : r.type === 'income' ? 'pos' : ''}">${money((r.type === 'expense' ? -1 : 1) * r.amount, a ? a.currency : undefined)}</b>
        ${r.done ? '' : `<button class="btn small ${late ? 'primary' : ''}" data-pay="${r.id}">Registra</button>`}</div></div>`;
  }).join('') || '<p class="muted pad">Nessun pagamento pianificato.</p>'}
  </div>
  <button class="btn primary block" id="addRec">+ Nuovo pagamento pianificato</button>`;
  $('#addRec', v).onclick = () => recurringForm();
  $$('[data-edit-rec]', v).forEach(b => b.onclick = () => recurringForm(S.recurring.find(r => r.id === b.dataset.editRec)));
  $$('[data-pay]', v).forEach(b => b.onclick = () => {
    const r = S.recurring.find(x => x.id === b.dataset.pay);
    payRecurring(r); commit(`Registrato «${r.name}». Prossima scadenza: ${fmtDate(r.next)}`);
  });
}

// ----- Budget e obiettivi -----
function viewBudgets(v) {
  const t = todayStr();
  const day = parseISO(t).getDate(), days = parseISO(monthEnd(t)).getDate();
  v.innerHTML = `
  <section class="card">
    <div class="card-head"><h3>Budget di ${esc(MESI[parseISO(t).getMonth()])}</h3><small class="muted">giorno ${day} di ${days}</small></div>
    ${S.budgets.length ? S.budgets.map(b => {
      const st = budgetStatus(b);
      const c = b.categoryId ? catById(b.categoryId) : null;
      const name = c ? `${c.icon} ${c.name}` : '💶 Tutte le spese';
      const cls = st.ratio >= 1 ? 'over' : st.forecast > st.limit * 1.02 ? 'warn' : 'ok';
      return `<button class="budget" data-bud="${b.id}">
        <div class="row"><span class="grow"><b>${esc(name)}</b></span><span>${money(st.spent)} / ${money(st.limit)}</span></div>
        <div class="bar ${cls}"><i style="width:${Math.min(100, st.ratio * 100)}%"></i><em style="left:${day / days * 100}%"></em></div>
        <small class="muted">${st.left >= 0 ? 'Restano ' + money(st.left) : 'Superato di ' + money(-st.left)}${cls !== 'ok' || st.ratio < 1 ? ` · previsione fine mese ${money(st.forecast)}` : ''}${st.left > 0 && days - day > 0 ? ` · ${money(st.left / (days - day + 1))}/giorno` : ''}</small>
      </button>`;
    }).join('') : '<p class="muted">Nessun budget. Imposta un limite mensile per una categoria o per tutte le spese: l\'app ti avvisa se stai per superarlo.</p>'}
    <button class="btn block" id="addBud">+ Nuovo budget</button>
  </section>
  <section class="card">
    <h3>Obiettivi di risparmio</h3>
    ${S.goals.length ? S.goals.map(g => {
      const cur = goalCurrent(g);
      const ratio = g.target ? cur / g.target : 0;
      let extra = '';
      if (g.deadline && cur < g.target) {
        const monthsLeft = Math.max(1, Math.round(daysBetween(t, g.deadline) / 30.44));
        extra = ` · servono ${money((g.target - cur) / monthsLeft)}/mese fino a ${fmtDate(g.deadline)}`;
      }
      return `<button class="budget" data-goal="${g.id}">
        <div class="row"><span class="grow"><b>🎯 ${esc(g.name)}</b></span><span>${money(cur)} / ${money(g.target)}</span></div>
        <div class="bar goal" style="--c:${g.color || 'var(--accent)'}"><i style="width:${Math.min(100, ratio * 100)}%"></i></div>
        <small class="muted">${ratio >= 1 ? '🎉 Obiettivo raggiunto!' : pct(ratio) + ' completato'}${extra}${g.accountId ? ' · collegato a ' + esc(accName(g.accountId)) : ''}</small></button>`;
    }).join('') : '<p class="muted">Nessun obiettivo. Esempi: fondo emergenze, vacanze, auto nuova.</p>'}
    <button class="btn block" id="addGoal">+ Nuovo obiettivo</button>
  </section>`;
  $('#addBud', v).onclick = () => budgetForm();
  $('#addGoal', v).onclick = () => goalForm();
  $$('[data-bud]', v).forEach(b => b.onclick = () => budgetForm(S.budgets.find(x => x.id === b.dataset.bud)));
  $$('[data-goal]', v).forEach(b => b.onclick = () => goalForm(S.goals.find(x => x.id === b.dataset.goal)));
}
function goalCurrent(g) {
  const a = g.accountId && accById(g.accountId);
  return a ? accountBalance(a) * rateOf(a) : (Number(g.saved) || 0);
}

// ----- Altro -----
function viewMore(v) {
  const lb = S.settings.lastBackup;
  v.innerHTML = `
  <section class="card menu">
    <h3>Dati</h3>
    <button data-act="accounts">🏦 Conti <small>${S.accounts.length}</small></button>
    <button data-act="categories">🏷️ Categorie <small>${S.categories.length}</small></button>
    <button data-act="rules">🪄 Regole di categorizzazione <small>${S.rules.length}</small></button>
    <button data-act="import">📥 Importa CSV della banca</button>
  </section>
  <section class="card menu">
    <h3>Backup</h3>
    <button data-act="backup">💾 Esporta backup <small>${lb ? 'ultimo: ' + esc(fmtDate(lb.slice(0, 10))) : 'mai fatto'}</small></button>
    <button data-act="restore">♻️ Ripristina backup</button>
    <button data-act="excel">📊 Esporta movimenti per Excel</button>
  </section>
  <section class="card menu">
    <h3>Impostazioni</h3>
    <button data-act="pin">🔐 PIN di accesso <small>${S.settings.pinHash ? 'attivo' : 'non attivo'}</small></button>
    <button data-act="currency">💱 Valuta principale <small>${esc(S.settings.currency)}</small></button>
    <button data-act="install">📲 Aggiungi alla schermata Home</button>
  </section>
  <section class="card menu">
    <h3>Zona pericolosa</h3>
    <button data-act="demo">🧪 Carica dati di esempio</button>
    <button data-act="wipe" class="danger">🗑️ Cancella tutti i dati</button>
  </section>
  <p class="muted small center">Portafoglio · i dati sono salvati solo in questo browser su questo dispositivo.<br>${S.transactions.length} movimenti · ${(new Blob([localStorage.getItem(STORAGE_KEY) || '']).size / 1024).toFixed(0)} KB</p>`;
  const acts = {
    accounts: accountsList, categories: categoriesList, rules: rulesList, import: importStart,
    backup: exportBackup, restore: restoreBackup, excel: exportExcel, pin: pinSettings, currency: currencySettings,
    install: installHelp,
    demo: () => { if (confirm('Sostituire TUTTI i dati attuali con dati di esempio?')) { replaceState(demoState()); setTab('home'); } },
    wipe: wipeAll
  };
  $$('[data-act]', v).forEach(b => b.onclick = () => acts[b.dataset.act]());
}

// ---------- Moduli ----------
function txForm(tx, preset) {
  const isNew = !tx;
  tx = tx ? { ...tx } : Object.assign({ type: 'expense', amount: '', accountId: (activeAccounts()[0] || {}).id, date: todayStr(), note: '' }, preset || {});
  if (!S.accounts.length) { toast('Crea prima un conto'); accountForm(); return; }
  const origCat = tx.categoryId;
  const body = `
  <form id="txf" autocomplete="off">
    ${tx.type === 'adjust' ? '<p class="muted">Correzione manuale del saldo (non conta nelle statistiche). Importo positivo o negativo.</p>' : `
    <div class="seg" role="tablist">
      ${[['expense', 'Uscita'], ['income', 'Entrata'], ['transfer', 'Trasferimento']].map(([k, l]) => `<button type="button" data-type="${k}" class="${tx.type === k ? 'on' : ''}">${l}</button>`).join('')}
    </div>`}
    <label class="amount-field"><span id="sign">${tx.type === 'expense' ? '−' : tx.type === 'income' ? '+' : ''}</span>
      <input name="amount" inputmode="decimal" placeholder="0,00" value="${tx.amount !== '' ? String(tx.amount).replace('.', ',') : ''}" required aria-label="Importo"></label>
    <label>Conto${tx.type === 'transfer' ? ' di partenza' : ''}<select name="accountId">${accOptions(tx.accountId)}</select></label>
    <div id="toWrap" ${tx.type === 'transfer' ? '' : 'hidden'}>
      <label>Verso il conto<select name="toAccountId">${accOptions(tx.toAccountId, '— scegli —')}</select></label>
      <label id="toAmtWrap" hidden>Importo accreditato (valuta del conto di arrivo)<input name="toAmount" inputmode="decimal" value="${tx.toAmount != null ? String(tx.toAmount).replace('.', ',') : ''}"></label>
    </div>
    <div id="catWrap" ${tx.type === 'transfer' || tx.type === 'adjust' ? 'hidden' : ''}>
      <span class="lbl">Categoria</span><div class="cat-grid" id="catGrid"></div>
    </div>
    <div class="two"><label>Data<input type="date" name="date" value="${tx.date}" required></label>
    <label>Nota<input name="note" value="${esc(tx.note)}" placeholder="es. Esselunga"></label></div>
    <label class="check" id="ruleWrap" hidden><input type="checkbox" name="mkRule"> Usa sempre questa categoria per le descrizioni che contengono
      <input name="ruleKw" value="${esc((tx.note || '').split(/\s+/).slice(0, 2).join(' '))}"></label>
    <div class="actions">
      ${isNew ? '' : '<button type="button" class="btn danger" id="del">Elimina</button><button type="button" class="btn" id="dup">Duplica</button>'}
      <button class="btn primary grow">Salva</button>
    </div>
  </form>`;
  openSheet(isNew ? 'Nuovo movimento' : 'Modifica movimento', body, (b, wrap) => {
    const f = $('#txf', b);
    let type = tx.type, catId = tx.categoryId;
    const drawCats = () => {
      const kind = type === 'income' ? 'income' : 'expense';
      const list = S.categories.filter(c => (c.kind === kind || c.kind === 'both') && !c.system);
      if (!list.some(c => c.id === catId)) catId = (list[0] || {}).id;
      $('#catGrid', b).innerHTML = list.map(c => `<button type="button" class="cat ${c.id === catId ? 'on' : ''}" data-c="${c.id}" style="--c:${c.color}"><span>${esc(c.icon)}</span>${esc(c.name)}</button>`).join('')
        + `<button type="button" class="cat ${catById(catId) && catById(catId).system ? 'on' : ''}" data-c="${transferCat().id}" style="--c:#64748b"><span>🔁</span>Giroconto</button>`;
      $$('[data-c]', b).forEach(x => x.onclick = () => { catId = x.dataset.c; drawCats(); $('#ruleWrap', b).hidden = !(tx.imported && catId !== origCat); });
    };
    const checkCur = () => {
      const a = accById(f.accountId.value), to = accById(f.toAccountId.value);
      $('#toAmtWrap', b).hidden = !(type === 'transfer' && a && to && a.currency !== to.currency);
    };
    $$('[data-type]', b).forEach(x => x.onclick = () => {
      type = x.dataset.type;
      $$('[data-type]', b).forEach(y => y.classList.toggle('on', y === x));
      $('#toWrap', b).hidden = type !== 'transfer';
      $('#catWrap', b).hidden = type === 'transfer';
      $('#sign', b).textContent = type === 'expense' ? '−' : type === 'income' ? '+' : '';
      drawCats(); checkCur();
    });
    f.accountId.onchange = checkCur; f.toAccountId.onchange = checkCur;
    if (type !== 'adjust') drawCats();
    checkCur();
    if (isNew) setTimeout(() => f.amount.focus(), 250);
    f.onsubmit = e => {
      e.preventDefault();
      let amount = parseAmount(f.amount.value);
      if (isNaN(amount) || amount === 0) { toast('Inserisci un importo'); return; }
      if (type !== 'adjust') amount = Math.abs(amount);
      const out = Object.assign(tx, { type, amount: round2(amount), accountId: f.accountId.value, date: f.date.value || todayStr(), note: f.note.value.trim() });
      if (type === 'transfer') {
        if (!f.toAccountId.value || f.toAccountId.value === f.accountId.value) { toast('Scegli un conto di arrivo diverso'); return; }
        out.toAccountId = f.toAccountId.value; out.categoryId = transferCat().id;
        const ta = parseAmount(f.toAmount.value);
        out.toAmount = !$('#toAmtWrap', b).hidden && !isNaN(ta) ? round2(Math.abs(ta)) : undefined;
      } else if (type !== 'adjust') { out.categoryId = catId; delete out.toAccountId; delete out.toAmount; }
      if (f.mkRule.checked && f.ruleKw.value.trim()) S.rules.push({ id: uid(), keyword: f.ruleKw.value.trim(), categoryId: catId });
      if (isNew) { out.id = uid(); S.transactions.push(out); }
      else { const i = S.transactions.findIndex(t => t.id === out.id); S.transactions[i] = out; }
      closeSheet(wrap); commit(isNew ? 'Movimento salvato' : 'Modifiche salvate');
      if (type === 'expense') budgetCheck(out);
    };
    const del = $('#del', b);
    if (del) del.onclick = () => { if (confirm('Eliminare questo movimento?')) { S.transactions = S.transactions.filter(t => t.id !== tx.id); closeSheet(wrap); commit('Movimento eliminato'); } };
    const dup = $('#dup', b);
    if (dup) dup.onclick = () => { closeSheet(wrap); const c = { ...tx }; delete c.id; delete c.importKey; delete c.recurringId; c.date = todayStr(); setTimeout(() => txForm(null, c), 50); };
  });
}

// Avviso immediato dopo una spesa che fa superare (o quasi) un budget.
function budgetCheck(t) {
  if (t.date.slice(0, 7) !== todayStr().slice(0, 7)) return;
  for (const b of S.budgets) {
    if (b.categoryId && b.categoryId !== t.categoryId) continue;
    const st = budgetStatus(b);
    const name = b.categoryId ? catById(b.categoryId).name : 'Spese totali';
    if (st.ratio >= 1) return toast(`⛔ Budget «${name}» superato (${money(st.spent)} su ${money(st.limit)})`, 4500);
    if (st.ratio >= 0.8) return toast(`⚠️ Budget «${name}» all'${Math.round(st.ratio * 100)}%`, 4000);
  }
}

function accountsList() {
  const body = `<div class="list">${S.accounts.sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map((a, i) => `<div class="row item">
    <span class="dot" style="background:${a.color}"></span>
    <button class="grow left" data-a="${a.id}"><b>${accIcon(a)} ${esc(a.name)}</b><small>${esc(ACCOUNT_TYPES[a.type]?.label || '')} · ${money(accountBalance(a), a.currency)}${a.archived ? ' · archiviato' : ''}</small></button>
    <button class="icon-btn" data-up="${i}" aria-label="Sposta su" ${i ? '' : 'disabled'}>▲</button></div>`).join('')}</div>
    <button class="btn primary block" id="newAcc">+ Nuovo conto</button>`;
  openSheet('Conti', body, (b, wrap) => {
    $$('[data-a]', b).forEach(x => x.onclick = () => { closeSheet(wrap); setTimeout(() => accountForm(accById(x.dataset.a)), 50); });
    $$('[data-up]', b).forEach(x => x.onclick = () => {
      const i = Number(x.dataset.up); const arr = S.accounts;
      [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]]; arr.forEach((a, k) => a.order = k);
      saveState(); closeSheet(wrap); setTimeout(accountsList, 50); render();
    });
    $('#newAcc', b).onclick = () => { closeSheet(wrap); setTimeout(() => accountForm(), 50); };
  });
}

function accountForm(a) {
  const isNew = !a;
  a = a ? { ...a } : { name: '', type: 'bank', color: PALETTE[S.accounts.length % PALETTE.length], initial: 0, currency: S.settings.currency, rate: 1 };
  const bal = isNew ? 0 : accountBalance(a);
  const n = S.transactions.filter(t => t.accountId === a.id || t.toAccountId === a.id).length;
  const body = `<form id="af">
    <label>Nome<input name="name" value="${esc(a.name)}" required placeholder="es. Revolut"></label>
    <label>Tipo<select name="type">${Object.entries(ACCOUNT_TYPES).map(([k, v]) => `<option value="${k}" ${k === a.type ? 'selected' : ''}>${v.icon} ${v.label}</option>`).join('')}</select></label>
    <span class="lbl">Colore</span>${colorPicker('color', a.color)}
    <div class="two"><label>Saldo iniziale<input name="initial" inputmode="decimal" value="${String(a.initial ?? 0).replace('.', ',')}"></label>
    <label>Valuta<input name="currency" value="${esc(a.currency)}" maxlength="3" style="text-transform:uppercase"></label></div>
    <label id="rateWrap" ${a.currency !== S.settings.currency ? '' : 'hidden'}>Cambio: 1 <span id="rc">${esc(a.currency)}</span> = ? ${esc(S.settings.currency)}<input name="rate" inputmode="decimal" value="${String(a.rate || 1).replace('.', ',')}"></label>
    <p class="muted small">Il saldo iniziale è il saldo prima del primo movimento registrato.</p>
    <label class="check"><input type="checkbox" name="excluded" ${a.excluded ? 'checked' : ''}> Escludi dal patrimonio totale</label>
    ${isNew ? '' : `<label class="check"><input type="checkbox" name="archived" ${a.archived ? 'checked' : ''}> Archiviato (nascosto)</label>
    <div class="card inner"><div class="row"><span class="grow">Saldo attuale<br><b>${money(bal, a.currency)}</b></span><button type="button" class="btn small" id="fix">Correggi saldo</button></div>
    <small class="muted">Utile per gli investimenti o se il saldo non coincide con quello della banca: crea una «correzione saldo».</small></div>`}
    <div class="actions">${isNew ? '' : '<button type="button" class="btn danger" id="del">Elimina</button>'}<button class="btn primary grow">Salva</button></div>
  </form>`;
  openSheet(isNew ? 'Nuovo conto' : 'Modifica conto', body, (b, wrap) => {
    const f = $('#af', b);
    f.currency.oninput = () => { const c = f.currency.value.toUpperCase(); $('#rc', b).textContent = c; $('#rateWrap', b).hidden = c === S.settings.currency || c.length !== 3; };
    f.onsubmit = e => {
      e.preventDefault();
      const cur = f.currency.value.trim().toUpperCase() || S.settings.currency;
      if (!/^[A-Z]{3}$/.test(cur)) { toast('Valuta: usa il codice di 3 lettere (EUR, USD, GBP…)'); return; }
      const out = Object.assign(a, {
        name: f.name.value.trim(), type: f.type.value, color: (f.color.value || a.color), initial: round2(parseAmount(f.initial.value) || 0),
        currency: cur, rate: cur === S.settings.currency ? 1 : (parseAmount(f.rate.value) || 1), excluded: f.excluded.checked
      });
      if (f.archived) out.archived = f.archived.checked;
      if (isNew) { out.id = uid(); out.order = S.accounts.length; S.accounts.push(out); }
      else S.accounts[S.accounts.findIndex(x => x.id === out.id)] = out;
      closeSheet(wrap); commit('Conto salvato');
    };
    const fix = $('#fix', b);
    if (fix) fix.onclick = () => {
      const v = prompt(`Saldo reale attuale di «${a.name}»:`, String(bal).replace('.', ','));
      if (v === null) return;
      const nv = parseAmount(v);
      if (isNaN(nv)) return toast('Importo non valido');
      const diff = round2(nv - bal);
      if (!diff) return toast('Il saldo è già corretto');
      S.transactions.push({ id: uid(), type: 'adjust', amount: diff, accountId: a.id, date: todayStr(), note: 'Correzione saldo' });
      closeSheet(wrap); commit('Saldo aggiornato');
    };
    const del = $('#del', b);
    if (del) del.onclick = () => {
      if (n && !confirm(`Il conto ha ${n} movimenti, che verranno eliminati. In alternativa puoi archiviarlo. Eliminare comunque?`)) return;
      if (!n && !confirm('Eliminare il conto?')) return;
      S.transactions = S.transactions.filter(t => t.accountId !== a.id && t.toAccountId !== a.id);
      S.recurring = S.recurring.filter(r => r.accountId !== a.id && r.toAccountId !== a.id);
      S.goals.forEach(g => { if (g.accountId === a.id) g.accountId = null; });
      S.accounts = S.accounts.filter(x => x.id !== a.id);
      closeSheet(wrap); commit('Conto eliminato');
    };
  });
}

function categoriesList() {
  const grp = k => S.categories.filter(c => c.kind === k);
  const sec = (title, k) => `<h4>${title}</h4><div class="list">${grp(k).map(c => `<button class="row item left" data-c="${c.id}">
    <span class="cat-ic" style="--c:${c.color}">${esc(c.icon)}</span><span class="grow">${esc(c.name)}${c.noStats ? ' <small class="muted">(esclusa dalle statistiche)</small>' : ''}</span></button>`).join('')}</div>`;
  openSheet('Categorie', sec('Uscite', 'expense') + sec('Entrate', 'income') + sec('Entrambe', 'both') + '<button class="btn primary block" id="newCat">+ Nuova categoria</button>', (b, wrap) => {
    $$('[data-c]', b).forEach(x => x.onclick = () => { closeSheet(wrap); setTimeout(() => categoryForm(catById(x.dataset.c)), 50); });
    $('#newCat', b).onclick = () => { closeSheet(wrap); setTimeout(() => categoryForm(), 50); };
  });
}

function categoryForm(c) {
  const isNew = !c;
  c = c ? { ...c } : { name: '', icon: '🏷️', color: PALETTE[S.categories.length % PALETTE.length], kind: 'expense' };
  const body = `<form id="cf">
    <div class="two"><label>Icona (emoji)<input name="icon" value="${esc(c.icon)}" maxlength="4"></label>
    <label>Nome<input name="name" value="${esc(c.name)}" required></label></div>
    <label>Tipo<select name="kind" ${c.system ? 'disabled' : ''}><option value="expense" ${c.kind === 'expense' ? 'selected' : ''}>Uscite</option><option value="income" ${c.kind === 'income' ? 'selected' : ''}>Entrate</option><option value="both" ${c.kind === 'both' ? 'selected' : ''}>Entrambe</option></select></label>
    <span class="lbl">Colore</span>${colorPicker('color', c.color)}
    <label class="check"><input type="checkbox" name="noStats" ${c.noStats ? 'checked' : ''} ${c.system ? 'disabled' : ''}> Escludi dalle statistiche (es. spostamenti tra i tuoi conti)</label>
    <div class="actions">${isNew || c.system ? '' : '<button type="button" class="btn danger" id="del">Elimina</button>'}<button class="btn primary grow">Salva</button></div></form>`;
  openSheet(isNew ? 'Nuova categoria' : 'Modifica categoria', body, (b, wrap) => {
    const f = $('#cf', b);
    f.onsubmit = e => {
      e.preventDefault();
      Object.assign(c, { name: f.name.value.trim(), icon: f.icon.value.trim() || '🏷️', color: f.color.value || c.color });
      if (!c.system) { c.kind = f.kind.value; c.noStats = f.noStats.checked; }
      if (isNew) { c.id = uid(); S.categories.push(c); } else S.categories[S.categories.findIndex(x => x.id === c.id)] = c;
      closeSheet(wrap); commit('Categoria salvata');
    };
    const del = $('#del', b);
    if (del) del.onclick = () => {
      const used = S.transactions.filter(t => t.categoryId === c.id).length;
      if (!confirm(used ? `${used} movimenti usano questa categoria: verranno spostati in «Altre spese/Altre entrate». Eliminare?` : 'Eliminare la categoria?')) return;
      S.categories = S.categories.filter(x => x.id !== c.id);
      S.transactions.forEach(t => { if (t.categoryId === c.id) t.categoryId = categorize('', t.type === 'income' ? 1 : -1); });
      S.recurring.forEach(r => { if (r.categoryId === c.id) r.categoryId = categorize('', r.type === 'income' ? 1 : -1); });
      S.budgets = S.budgets.filter(x => x.categoryId !== c.id);
      S.rules = S.rules.filter(x => x.categoryId !== c.id);
      closeSheet(wrap); commit('Categoria eliminata');
    };
  });
}

function rulesList() {
  const body = `<p class="muted">Quando importi un CSV, se la descrizione contiene la parola chiave viene assegnata la categoria. Se più regole corrispondono vale l'ultima.</p>
    <div class="list">${S.rules.map(r => { const c = catById(r.categoryId); return `<div class="row item"><span class="grow">«${esc(r.keyword)}» → ${c ? esc(c.icon + ' ' + c.name) : '?'}</span><button class="icon-btn" data-del="${r.id}" aria-label="Elimina regola">🗑️</button></div>`; }).join('') || '<p class="muted">Nessuna regola.</p>'}</div>
    <form id="rf" class="inline-form"><input name="kw" placeholder="Parola chiave, es. esselunga" required><select name="cat">${catOptions(null)}</select><button class="btn primary">Aggiungi</button></form>
    <button class="btn block" id="reapply">Applica le regole ai movimenti già importati</button>`;
  openSheet('Regole di categorizzazione', body, (b, wrap) => {
    const reopen = () => { closeSheet(wrap); setTimeout(rulesList, 50); };
    $$('[data-del]', b).forEach(x => x.onclick = () => { S.rules = S.rules.filter(r => r.id !== x.dataset.del); saveState(); reopen(); });
    $('#rf', b).onsubmit = e => { e.preventDefault(); const f = e.target; S.rules.push({ id: uid(), keyword: f.kw.value.trim(), categoryId: f.cat.value }); saveState(); reopen(); };
    $('#reapply', b).onclick = () => {
      let n = 0;
      for (const t of S.transactions) {
        if (!t.imported || (t.type !== 'expense' && t.type !== 'income')) continue;
        const low = (t.note || '').toLowerCase();
        const r = [...S.rules].reverse().find(r => r.keyword && low.includes(r.keyword.toLowerCase()));
        if (r && r.categoryId !== t.categoryId && catById(r.categoryId)) { t.categoryId = r.categoryId; n++; }
      }
      commit(`${n} movimenti ricategorizzati`);
    };
  });
}

function recurringForm(r) {
  const isNew = !r;
  r = r ? { ...r } : { name: '', type: 'expense', amount: '', accountId: (activeAccounts()[0] || {}).id, categoryId: null, freq: 'month', every: 1, next: todayStr(), auto: false };
  if (!S.accounts.length) { toast('Crea prima un conto'); return; }
  const body = `<form id="rf2">
    <label>Nome<input name="name" value="${esc(r.name)}" placeholder="es. Affitto, Netflix, Stipendio" required></label>
    <div class="seg">${[['expense', 'Uscita'], ['income', 'Entrata'], ['transfer', 'Trasferimento']].map(([k, l]) => `<button type="button" data-type="${k}" class="${r.type === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div class="two"><label>Importo<input name="amount" inputmode="decimal" value="${r.amount !== '' ? String(r.amount).replace('.', ',') : ''}" required></label>
    <label>Conto<select name="accountId">${accOptions(r.accountId)}</select></label></div>
    <label id="toW" ${r.type === 'transfer' ? '' : 'hidden'}>Verso il conto<select name="toAccountId">${accOptions(r.toAccountId, '— scegli —')}</select></label>
    <label id="catW" ${r.type === 'transfer' ? 'hidden' : ''}>Categoria<select name="categoryId"></select></label>
    <div class="two"><label>Ogni<input name="every" type="number" min="1" value="${r.every || 1}"></label>
    <label>&nbsp;<select name="freq">${Object.entries(FREQ).map(([k, l]) => `<option value="${k}" ${k === r.freq ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
    <div class="two"><label>Prossima scadenza<input type="date" name="next" value="${r.next}" required></label>
    <label>Fino al (facoltativo)<input type="date" name="until" value="${r.until || ''}"></label></div>
    <label class="check"><input type="checkbox" name="auto" ${r.auto ? 'checked' : ''}> Registra in automatico alla scadenza</label>
    <div class="actions">${isNew ? '' : '<button type="button" class="btn danger" id="del">Elimina</button>'}<button class="btn primary grow">Salva</button></div></form>`;
  openSheet(isNew ? 'Nuovo pagamento pianificato' : 'Modifica pianificato', body, (b, wrap) => {
    const f = $('#rf2', b); let type = r.type;
    const fillCats = () => { f.categoryId.innerHTML = catOptions(r.categoryId, type === 'income' ? 'income' : 'expense'); };
    fillCats();
    $$('[data-type]', b).forEach(x => x.onclick = () => {
      type = x.dataset.type; $$('[data-type]', b).forEach(y => y.classList.toggle('on', y === x));
      $('#toW', b).hidden = type !== 'transfer'; $('#catW', b).hidden = type === 'transfer'; fillCats();
    });
    f.onsubmit = e => {
      e.preventDefault();
      const amount = Math.abs(parseAmount(f.amount.value));
      if (!amount) return toast('Importo non valido');
      if (type === 'transfer' && (!f.toAccountId.value || f.toAccountId.value === f.accountId.value)) return toast('Scegli un conto di arrivo diverso');
      Object.assign(r, { name: f.name.value.trim(), type, amount: round2(amount), accountId: f.accountId.value, toAccountId: type === 'transfer' ? f.toAccountId.value : undefined,
        categoryId: type === 'transfer' ? transferCat().id : f.categoryId.value, every: Math.max(1, parseInt(f.every.value) || 1), freq: f.freq.value,
        next: f.next.value, dayOfMonth: parseISO(f.next.value).getDate(), until: f.until.value || undefined, auto: f.auto.checked, done: false });
      if (r.until && r.next > r.until) r.done = true;
      if (isNew) { r.id = uid(); S.recurring.push(r); } else S.recurring[S.recurring.findIndex(x => x.id === r.id)] = r;
      runAutoRecurring();
      closeSheet(wrap); commit('Pagamento pianificato salvato');
    };
    const del = $('#del', b);
    if (del) del.onclick = () => { if (confirm('Eliminare il pagamento pianificato? I movimenti già registrati restano.')) { S.recurring = S.recurring.filter(x => x.id !== r.id); closeSheet(wrap); commit('Eliminato'); } };
  });
}

function budgetForm(bu) {
  const isNew = !bu;
  bu = bu ? { ...bu } : { categoryId: null, limit: '' };
  const body = `<form id="bf">
    <label>Categoria<select name="cat"><option value="">💶 Tutte le spese</option>${S.categories.filter(c => c.kind !== 'income' && !c.noStats).map(c => `<option value="${c.id}" ${c.id === bu.categoryId ? 'selected' : ''}>${esc(c.icon)} ${esc(c.name)}</option>`).join('')}</select></label>
    <label>Limite mensile (${esc(S.settings.currency)})<input name="limit" inputmode="decimal" value="${bu.limit !== '' ? String(bu.limit).replace('.', ',') : ''}" required></label>
    <p class="muted small">Riceverai un avviso quando arrivi all'80%, quando lo superi e quando, al ritmo attuale, lo supererai entro fine mese.</p>
    <div class="actions">${isNew ? '' : '<button type="button" class="btn danger" id="del">Elimina</button>'}<button class="btn primary grow">Salva</button></div></form>`;
  openSheet(isNew ? 'Nuovo budget' : 'Modifica budget', body, (b, wrap) => {
    const f = $('#bf', b);
    f.onsubmit = e => {
      e.preventDefault();
      const limit = Math.abs(parseAmount(f.limit.value));
      if (!limit) return toast('Limite non valido');
      Object.assign(bu, { categoryId: f.cat.value || null, limit: round2(limit) });
      if (isNew) { bu.id = uid(); S.budgets.push(bu); } else S.budgets[S.budgets.findIndex(x => x.id === bu.id)] = bu;
      closeSheet(wrap); commit('Budget salvato');
    };
    const del = $('#del', b);
    if (del) del.onclick = () => { S.budgets = S.budgets.filter(x => x.id !== bu.id); closeSheet(wrap); commit('Budget eliminato'); };
  });
}

function goalForm(g) {
  const isNew = !g;
  g = g ? { ...g } : { name: '', target: '', accountId: null, saved: 0, deadline: '', color: '#14b8a6' };
  const body = `<form id="gf">
    <label>Nome<input name="name" value="${esc(g.name)}" placeholder="es. Vacanze estate" required></label>
    <div class="two"><label>Obiettivo (${esc(S.settings.currency)})<input name="target" inputmode="decimal" value="${g.target !== '' ? String(g.target).replace('.', ',') : ''}" required></label>
    <label>Entro il (facoltativo)<input type="date" name="deadline" value="${g.deadline || ''}"></label></div>
    <label>Collega a un conto<select name="acc">${accOptions(g.accountId, '— nessuno: aggiorno io la cifra —')}</select></label>
    <label id="savedW" ${g.accountId ? 'hidden' : ''}>Già messo da parte<input name="saved" inputmode="decimal" value="${String(g.saved || 0).replace('.', ',')}"></label>
    <p class="muted small">Se colleghi un conto (es. conto deposito), il progresso è il suo saldo.</p>
    <span class="lbl">Colore</span>${colorPicker('color', g.color)}
    <div class="actions">${isNew ? '' : '<button type="button" class="btn danger" id="del">Elimina</button>'}<button class="btn primary grow">Salva</button></div></form>`;
  openSheet(isNew ? 'Nuovo obiettivo' : 'Modifica obiettivo', body, (b, wrap) => {
    const f = $('#gf', b);
    f.acc.onchange = () => { $('#savedW', b).hidden = !!f.acc.value; };
    f.onsubmit = e => {
      e.preventDefault();
      const target = Math.abs(parseAmount(f.target.value));
      if (!target) return toast('Obiettivo non valido');
      Object.assign(g, { name: f.name.value.trim(), target: round2(target), deadline: f.deadline.value || '', accountId: f.acc.value || null, saved: round2(parseAmount(f.saved.value) || 0), color: f.color.value || g.color });
      if (isNew) { g.id = uid(); S.goals.push(g); } else S.goals[S.goals.findIndex(x => x.id === g.id)] = g;
      closeSheet(wrap); commit('Obiettivo salvato');
    };
    const del = $('#del', b);
    if (del) del.onclick = () => { S.goals = S.goals.filter(x => x.id !== g.id); closeSheet(wrap); commit('Obiettivo eliminato'); };
  });
}

// ---------- Import CSV ----------
function importStart() {
  if (!S.accounts.length) return toast('Crea prima un conto');
  const body = `<p class="muted">Scarica l'estratto conto in formato CSV dall'app o dal sito della banca (Revolut, PayPal, BBVA, ING…) e selezionalo qui. Il file viene letto solo sul telefono.</p>
    <label>Conto di destinazione<select id="impAcc">${accOptions()}</select></label>
    <label class="file-btn btn primary block">Scegli file CSV<input type="file" id="impFile" accept=".csv,.txt,text/csv,text/plain" hidden></label>
    <p class="muted small">I movimenti già importati in precedenza vengono riconosciuti e saltati.</p>`;
  openSheet('Importa CSV', body, (b, wrap) => {
    $('#impFile', b).onchange = async e => {
      const file = e.target.files[0]; if (!file) return;
      const text = await readFileText(file);
      const accId = $('#impAcc', b).value;
      closeSheet(wrap);
      setTimeout(() => importMapping(text, accId, file.name), 50);
    };
  });
}

function importMapping(text, accountId, fileName) {
  const { rows } = parseCSV(text);
  if (rows.length < 2) return toast('Il file sembra vuoto o non è un CSV');
  const hi = findHeaderRow(rows);
  const headers = rows[hi];
  const sig = headers.join('|').toLowerCase();
  const saved = S.importMaps[sig];
  const map = saved ? { ...saved.map } : guessMapping(headers);
  const opts = saved ? { ...saved.opts } : { dateOrder: 'dmy', invert: false };
  const colSel = (key, label, optional) => `<label>${label}<select data-m="${key}">${optional ? '<option value="-1">— nessuna —</option>' : '<option value="-1">— scegli —</option>'}${headers.map((h, i) => `<option value="${i}" ${map[key] === i ? 'selected' : ''}>${esc(h || 'Colonna ' + (i + 1))}</option>`).join('')}</select></label>`;
  const body = `
    <p class="muted small">${esc(fileName)} · ${rows.length - hi - 1} righe${map.preset ? ` · formato riconosciuto: <b>${esc(map.preset)}</b>` : ''}${saved ? ' · impostazioni ricordate' : ''}</p>
    <details ${map.preset || saved ? '' : 'open'}><summary>Colonne</summary>
      ${colSel('date', 'Data')}${colSel('desc', 'Descrizione')}
      ${colSel('amount', 'Importo (con segno)', true)}
      <p class="muted small">Se la banca separa uscite ed entrate in due colonne, lascia «Importo» su «nessuna» e scegli queste:</p>
      <div class="two">${colSel('debit', 'Uscite', true)}${colSel('credit', 'Entrate', true)}</div>
      ${colSel('fee', 'Commissione', true)}
      <div class="two">${colSel('status', 'Colonna stato', true)}<label>Importa solo se lo stato è<input data-o="statusOk" value="${esc(map.statusOk || '')}"></label></div>
      <div class="two"><label>Formato data<select data-o="dateOrder"><option value="dmy" ${opts.dateOrder !== 'mdy' ? 'selected' : ''}>giorno/mese/anno</option><option value="mdy" ${opts.dateOrder === 'mdy' ? 'selected' : ''}>mese/giorno/anno</option></select></label>
      <label class="check"><input type="checkbox" data-o="invert" ${opts.invert ? 'checked' : ''}> Inverti il segno</label></div>
    </details>
    <div id="impPrev"></div>
    <div class="actions"><button class="btn" data-close>Annulla</button><button class="btn primary grow" id="impGo">Importa</button></div>`;
  openSheet('Importa CSV', body, (b, wrap) => {
    let result;
    const preview = () => {
      $$('[data-m]', b).forEach(s => map[s.dataset.m] = Number(s.value));
      opts.dateOrder = $('[data-o="dateOrder"]', b).value; opts.invert = $('[data-o="invert"]', b).checked;
      map.statusOk = $('[data-o="statusOk"]', b).value.trim();
      if (map.date < 0 || (map.amount < 0 && map.debit < 0 && map.credit < 0)) { $('#impPrev', b).innerHTML = '<p class="banner warn">Scegli almeno le colonne Data e Importo.</p>'; result = null; return; }
      result = buildImport(rows, hi, map, accountId, opts);
      const fresh = result.txs.filter(t => !t.duplicate);
      const inc = fresh.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0), exp = fresh.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
      const cur = accById(accountId).currency;
      $('#impPrev', b).innerHTML = `<div class="banner info"><b>${fresh.length}</b> nuovi movimenti (+${money(inc, cur)} / −${money(exp, cur)})${result.txs.length - fresh.length ? ` · ${result.txs.length - fresh.length} già presenti, saltati` : ''}${result.skipped.length ? ` · ${result.skipped.length} righe ignorate` : ''}</div>
        ${result.skipped.length ? `<details><summary class="small">Righe ignorate</summary><ul class="small muted">${result.skipped.slice(0, 20).map(s => `<li>Riga ${s.row + 1}: ${esc(s.reason)}</li>`).join('')}</ul></details>` : ''}
        <div class="prev">${fresh.slice(0, 8).map(t => { const c = catById(t.categoryId) || {}; return `<div class="row small"><span>${esc(fmtDate(t.date))}</span><span class="grow ell">${esc(t.note)}</span><span>${esc(c.icon || '')}</span><b class="${t.type === 'expense' ? 'neg' : 'pos'}">${money((t.type === 'expense' ? -1 : 1) * t.amount, cur)}</b></div>`; }).join('')}
        ${fresh.length > 8 ? `<p class="muted small">…e altri ${fresh.length - 8}</p>` : ''}</div>`;
    };
    $$('select, input', b).forEach(x => x.onchange = preview);
    preview();
    $('#impGo', b).onclick = () => {
      if (!result) return;
      const fresh = result.txs.filter(t => !t.duplicate);
      if (!fresh.length) return toast('Nessun movimento nuovo da importare');
      fresh.forEach(t => { delete t.duplicate; S.transactions.push(t); });
      S.importMaps[sig] = { map: { ...map }, opts: { ...opts } };
      closeSheet(wrap);
      ui.filters = { q: '', acc: accountId, cat: '', month: '' };
      saveState(); setTab('records');
      toast(`Importati ${fresh.length} movimenti. Tocca un movimento per cambiarne la categoria.`, 4500);
    };
  });
}

// ---------- Backup ----------
function exportBackup() {
  S.settings.lastBackup = new Date().toISOString();
  saveState();
  download(`portafoglio-backup-${todayStr()}.json`, JSON.stringify(S, null, 1), 'application/json');
  render();
  toast('Backup scaricato. Conservalo in un posto sicuro (es. Google Drive).', 4000);
}
function restoreBackup() {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.json,application/json';
  inp.onchange = async () => {
    const file = inp.files[0]; if (!file) return;
    try {
      const data = JSON.parse(await readFileText(file));
      if (!data || !Array.isArray(data.accounts) || !Array.isArray(data.transactions)) throw new Error('formato');
      if (!confirm(`Il backup contiene ${data.accounts.length} conti e ${data.transactions.length} movimenti. Sostituire i dati attuali?`)) return;
      replaceState(data); setTab('home'); toast('Backup ripristinato');
    } catch { alert('Il file non è un backup valido di Portafoglio.'); }
  };
  inp.click();
}
function exportExcel() {
  const num = v => String(round2(v)).replace('.', ',');
  const rows = [['Data', 'Tipo', 'Conto', 'Conto destinazione', 'Categoria', 'Nota', 'Importo', 'Valuta']];
  const tipi = { expense: 'Uscita', income: 'Entrata', transfer: 'Trasferimento', adjust: 'Correzione' };
  for (const t of [...S.transactions].sort((a, b) => a.date.localeCompare(b.date))) {
    const a = accById(t.accountId) || {};
    const signed = t.type === 'expense' || t.type === 'transfer' ? -t.amount : t.amount;
    rows.push([t.date.split('-').reverse().join('/'), tipi[t.type], a.name || '', t.toAccountId ? accName(t.toAccountId) : '', (catById(t.categoryId) || {}).name || '', t.note || '', num(signed), a.currency || '']);
  }
  const csv = '﻿' + rows.map(r => r.map(c => /[;"\n]/.test(String(c)) ? '"' + String(c).replace(/"/g, '""') + '"' : c).join(';')).join('\r\n');
  download(`portafoglio-movimenti-${todayStr()}.csv`, csv, 'text/csv;charset=utf-8');
  toast('File scaricato: si apre direttamente con Excel');
}
function wipeAll() {
  if (!confirm('Cancellare TUTTI i dati (conti, movimenti, impostazioni)? L\'operazione non si può annullare.')) return;
  if (!confirm('Sei sicuro? Se non hai un backup i dati andranno persi per sempre.')) return;
  localStorage.removeItem(STORAGE_KEY);
  replaceState(emptyState());
  $('#lock').hidden = true;
  setTab('home');
}

// ---------- Impostazioni ----------
function currencySettings() {
  const list = ['EUR', 'USD', 'GBP', 'CHF'];
  const body = `<p class="muted">Valuta usata per il patrimonio totale e le statistiche. I conti in altre valute vengono convertiti con il cambio indicato nel conto.</p>
    <form id="cur"><select name="c">${list.map(c => `<option ${c === S.settings.currency ? 'selected' : ''}>${c}</option>`).join('')}</select>
    <button class="btn primary block">Salva</button></form>`;
  openSheet('Valuta principale', body, (b, wrap) => {
    $('#cur', b).onsubmit = e => {
      e.preventDefault();
      const c = e.target.c.value, old = S.settings.currency;
      if (c === old) return closeSheet(wrap);
      S.settings.currency = c;
      S.accounts.forEach(a => { if (a.currency === c) a.rate = 1; else if (a.currency === old) a.rate = a.rate && a.rate !== 1 ? a.rate : 1; });
      closeSheet(wrap); commit('Valuta aggiornata. Controlla i cambi nei conti in valuta estera.');
    };
  });
}

function installHelp() {
  const can = !!deferredInstall;
  openSheet('Aggiungi alla schermata Home', `
    ${can ? '<button class="btn primary block" id="doInstall">Installa ora</button>' : ''}
    <ol class="steps">
      <li>Apri questa pagina con <b>Chrome</b> (o Samsung Internet).</li>
      <li>Tocca il menu <b>⋮</b> in alto a destra.</li>
      <li>Scegli <b>«Aggiungi a schermata Home»</b> oppure <b>«Installa app»</b>.</li>
    </ol>
    <p class="muted small">L'app funziona anche senza internet. I dati restano legati a questo browser: non cancellare i «dati dei siti» di Chrome senza aver fatto prima un backup.</p>`, b => {
    const d = $('#doInstall', b);
    if (d) d.onclick = async () => { deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; closeSheet(); };
  });
}

function pinSettings() {
  const has = !!S.settings.pinHash;
  const body = `<p class="muted">Il PIN impedisce a chi prende in mano il telefono di aprire l'app. <b>Se lo dimentichi non si può recuperare</b>: l'unica soluzione sarà cancellare i dati e ripristinare un backup.</p>
    <form id="pf">
      <label>${has ? 'Nuovo PIN' : 'PIN'} (4-8 cifre)<input name="p1" type="password" inputmode="numeric" pattern="[0-9]{4,8}" maxlength="8" required></label>
      <label>Ripeti PIN<input name="p2" type="password" inputmode="numeric" pattern="[0-9]{4,8}" maxlength="8" required></label>
      <label>Blocca dopo<select name="lock">${[[0, 'subito'], [1, '1 minuto'], [5, '5 minuti'], [15, '15 minuti']].map(([v, l]) => `<option value="${v}" ${S.settings.lockMinutes === v ? 'selected' : ''}>${l}</option>`).join('')}</select> in background</label>
      <div class="actions">${has ? '<button type="button" class="btn danger" id="rm">Disattiva PIN</button>' : ''}<button class="btn primary grow">Salva</button></div>
    </form>`;
  openSheet('PIN di accesso', body, (b, wrap) => {
    const f = $('#pf', b);
    f.onsubmit = async e => {
      e.preventDefault();
      if (f.p1.value !== f.p2.value) return toast('I due PIN non coincidono');
      const salt = uid();
      S.settings.pinSalt = salt; S.settings.pinHash = await sha256(salt + f.p1.value);
      S.settings.lockMinutes = Number(f.lock.value);
      closeSheet(wrap); commit('PIN attivato');
    };
    const rm = $('#rm', b);
    if (rm) rm.onclick = () => { S.settings.pinHash = null; S.settings.pinSalt = null; closeSheet(wrap); commit('PIN disattivato'); };
  });
}

// ---------- Blocco con PIN ----------
let hiddenAt = null, failCount = 0, lockedUntil = 0;
function showLock() {
  if (!S.settings.pinHash) return;
  const L = $('#lock');
  let pin = '';
  L.innerHTML = `<div class="lock-box"><img src="icons/icon-192.png" alt="" width="64" height="64"><h2>Portafoglio</h2><p class="muted" id="lmsg">Inserisci il PIN</p>
    <div class="dots" id="dots"></div>
    <div class="keypad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0, 'OK'].map(k => `<button data-k="${k}" aria-label="${k === '⌫' ? 'Cancella' : k === 'OK' ? 'Conferma' : k}">${k}</button>`).join('')}</div>
    <button class="link" id="forgot">PIN dimenticato?</button></div>`;
  L.hidden = false;
  const dots = () => { $('#dots').innerHTML = '<i></i>'.repeat(pin.length); };
  const check = async final => {
    if (Date.now() < lockedUntil) { pin = ''; dots(); $('#lmsg').textContent = 'Troppi tentativi: attendi 30 secondi'; return; }
    if (await sha256(S.settings.pinSalt + pin) === S.settings.pinHash) { L.hidden = true; L.innerHTML = ''; failCount = 0; return; }
    if (final || pin.length >= 8) fail();
  };
  const fail = () => {
    failCount++; pin = ''; dots();
    $('#lmsg').textContent = 'PIN errato';
    const box = L.querySelector('.lock-box'); box.classList.add('shake'); setTimeout(() => box.classList.remove('shake'), 400);
    if (failCount >= 5) { lockedUntil = Date.now() + 30000; failCount = 0; $('#lmsg').textContent = 'Troppi tentativi: riprova tra 30 secondi'; }
  };
  $$('[data-k]', L).forEach(btn => btn.onclick = () => {
    const k = btn.dataset.k;
    if (k === '⌫') { pin = pin.slice(0, -1); dots(); return; }
    if (k === 'OK') { if (pin.length >= 4) check(true); return; }
    if (pin.length < 8) pin += k;
    dots();
    if (pin.length >= 4) check(false);
  });
  $('#forgot').onclick = () => {
    if (confirm('Il PIN non è recuperabile. Puoi cancellare tutti i dati di questa app e poi ripristinare un backup. Procedere?')) wipeAll();
  };
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hiddenAt = Date.now();
  else if (S.settings.pinHash && hiddenAt && Date.now() - hiddenAt >= (S.settings.lockMinutes || 0) * 60000 && $('#lock').hidden) showLock();
});

// ---------- Avvio ----------
let deferredInstall = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; });

function requestPersist() {
  // Chiede al browser di non cancellare automaticamente i dati dell'app.
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
}

function init() {
  $$('.tabbar button').forEach(b => b.onclick = () => setTab(b.dataset.tab));
  $('#fab').onclick = () => txForm();
  const n = runAutoRecurring();
  setTab('home');
  if (n) toast(`Registrati ${n} pagamenti pianificati in automatico`);
  showLock();
  if (S.settings.onboarded) requestPersist();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').then(reg => {
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        nw && nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) {
            const t = $('#toast');
            t.innerHTML = 'Nuova versione disponibile. <button class="link" id="reload">Aggiorna</button>'; t.hidden = false;
            $('#reload').onclick = () => { nw.postMessage('skipWaiting'); };
          }
        });
      });
    }).catch(console.warn);
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloaded) { reloaded = true; location.reload(); } });
  }
}
init();
