// The Ledger front page: masthead statistics, the filter matrix,
// the ruled columns of deals, and the evidence panel for one deal.
// All state lives in this file; the page loads nothing over a network.

import { DEALS, EDITION } from './deals-data.js';
import {
  VERDICTS,
  discountPct,
  scoreDeal,
  scoreParts,
  verdictFor,
  evidenceLine,
  reasoningLines,
  money,
} from './verdict-engine.js';

const state = {
  query: '',
  category: 'all',
  store: 'all',
  band: 'all',
  verdict: 'all',
  sort: 'score',
  openDealId: null,
};

const BANDS = {
  all: () => true,
  '50-plus': (pct) => pct >= 50,
  '30-49': (pct) => pct >= 30 && pct < 50,
  '15-29': (pct) => pct >= 15 && pct < 30,
  'under-15': (pct) => pct < 15,
};

function el(id) {
  return document.getElementById(id);
}

function escapeHtml(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function enriched(deal) {
  return { ...deal, pct: discountPct(deal), score: scoreDeal(deal), verdict: verdictFor(deal) };
}

const ALL = DEALS.map(enriched);

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function bestDealOfTheDay() {
  return [...ALL].sort((a, b) => b.score - a.score || b.pct - a.pct)[0];
}

function renderMasthead() {
  const counts = { 'new-low': 0, strong: 0, routine: 0, inflated: 0 };
  for (const deal of ALL) counts[deal.verdict] += 1;
  const best = bestDealOfTheDay();
  el('stat-total').textContent = String(ALL.length);
  el('stat-median').textContent = `${Math.round(median(ALL.map((d) => d.pct)))}%`;
  el('stat-verdicts').textContent =
    `${counts['new-low']} New Low \u00b7 ${counts.strong} Strong \u00b7 ` +
    `${counts.routine} Routine \u00b7 ${counts.inflated} Inflated`;
  el('best-deal').innerHTML =
    `<span class="best-label">Best deal of the day</span> ` +
    `<strong>${escapeHtml(best.product)}</strong> at ${escapeHtml(best.store)} \u2014 ` +
    `${money(best.sale)} (was ${money(best.usual)}, ${Math.round(best.pct)}% off, ` +
    `score ${best.score}/100). ` +
    `<button type="button" class="text-button" data-open="${best.id}">Read the evidence</button>`;
}

function fillSelect(id, values, allLabel) {
  const select = el(id);
  select.innerHTML =
    `<option value="all">${allLabel}</option>` +
    values.map((v) => `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join('');
}

function visibleDeals() {
  const q = state.query.trim().toLowerCase();
  const filtered = ALL.filter((deal) => {
    if (q && !`${deal.product} ${deal.store} ${deal.category}`.toLowerCase().includes(q)) return false;
    if (state.category !== 'all' && deal.category !== state.category) return false;
    if (state.store !== 'all' && deal.store !== state.store) return false;
    if (state.verdict !== 'all' && deal.verdict !== state.verdict) return false;
    return BANDS[state.band](deal.pct);
  });
  const sorters = {
    score: (a, b) => b.score - a.score || b.pct - a.pct,
    discount: (a, b) => b.pct - a.pct,
    'price-low': (a, b) => a.sale - b.sale,
    'price-high': (a, b) => b.sale - a.sale,
  };
  return filtered.sort(sorters[state.sort]);
}

function stampHtml(deal) {
  return `<span class="stamp stamp-${deal.verdict}">${VERDICTS[deal.verdict].stamp}</span>`;
}

function dealCard(deal) {
  return `
  <article class="deal" data-deal="${deal.id}">
    <div class="deal-top">
      <span class="deal-store">${escapeHtml(deal.store)} \u00b7 ${escapeHtml(deal.category)}</span>
      ${stampHtml(deal)}
    </div>
    <h3 class="deal-title">${escapeHtml(deal.product)}</h3>
    <p class="price-line">
      <span class="sale">${money(deal.sale)}</span>
      <span class="usual">was ${money(deal.usual)}</span>
      <span class="off">\u2212${Math.round(deal.pct)}%</span>
      <span class="score">Score ${deal.score}/100</span>
    </p>
    <p class="evidence">${escapeHtml(evidenceLine(deal))}</p>
    <p class="checked">Checked ${escapeHtml(deal.checked)} \u00b7 ${escapeHtml(deal.source)}</p>
    <p class="deal-actions">
      <a class="store-link" href="${escapeHtml(deal.url)}" target="_blank" rel="noopener">At ${escapeHtml(deal.store)} \u2192</a>
      <button type="button" class="evidence-button" data-open="${deal.id}">Evidence</button>
    </p>
  </article>`;
}

function renderDeals() {
  const deals = visibleDeals();
  el('result-count').textContent =
    deals.length === ALL.length
      ? `Showing all ${ALL.length} deals in today's ledger.`
      : `Showing ${deals.length} of ${ALL.length} deals.`;
  el('deal-columns').innerHTML = deals.length
    ? deals.map(dealCard).join('')
    : '<p class="empty">No deal in today\u2019s ledger matches that combination. Loosen a filter and the columns fill again.</p>';
}

function scoreBar(label, value, max) {
  const width = Math.round((value / max) * 100);
  return `<div class="bar-row"><span>${label}</span><span class="bar"><span style="width:${width}%"></span></span><span>${value}/${max}</span></div>`;
}

function crossStoreHtml(deal) {
  const siblings = ALL.filter((d) => d.productKey === deal.productKey && d.id !== deal.id);
  if (!siblings.length) return '';
  const rows = siblings
    .map(
      (d) =>
        `<li>${escapeHtml(d.store)}: ${money(d.sale)} (was ${money(d.usual)}) \u2014 ${VERDICTS[d.verdict].label}, score ${d.score}/100. ` +
        `<a href="${escapeHtml(d.url)}" target="_blank" rel="noopener">At ${escapeHtml(d.store)} \u2192</a></li>`,
    )
    .join('');
  return `<h4>The same product at other stores</h4><ul class="cross-store">${rows}</ul>`;
}

function renderDetail(withScroll = false) {
  const panel = el('evidence-panel');
  const deal = ALL.find((d) => d.id === state.openDealId);
  if (!deal) {
    panel.hidden = true;
    panel.innerHTML = '';
    return;
  }
  const parts = scoreParts(deal);
  panel.hidden = false;
  panel.innerHTML = `
    <div class="panel-head">
      <span class="panel-kicker">Evidence panel \u00b7 ${escapeHtml(deal.store)}</span>
      ${stampHtml(deal)}
    </div>
    <h3>${escapeHtml(deal.product)}</h3>
    <p class="price-line">
      <span class="sale">${money(deal.sale)}</span>
      <span class="usual">was ${money(deal.usual)}</span>
      <span class="off">\u2212${Math.round(deal.pct)}%</span>
      <span class="score">Score ${deal.score}/100 \u00b7 ${VERDICTS[deal.verdict].label}</span>
    </p>
    <dl class="facts">
      <div><dt>Price read</dt><dd>${escapeHtml(deal.source)}</dd></div>
      <div><dt>Checked</dt><dd>${escapeHtml(deal.checked)}</dd></div>
      <div><dt>Store link</dt><dd><a href="${escapeHtml(deal.url)}" target="_blank" rel="noopener">Open at ${escapeHtml(deal.store)} \u2192</a></dd></div>
    </dl>
    <h4>How the verdict was reached</h4>
    ${scoreBar('Depth', parts.depth, 50)}
    ${scoreBar('Usual-price credibility', parts.credibility, 30)}
    ${scoreBar('Check directness', parts.freshness, 12)}
    ${scoreBar('Corroboration', parts.corroboration, 8)}
    <ul class="reasoning">${reasoningLines(deal).map((line) => `<li>${escapeHtml(line)}</li>`).join('')}</ul>
    <p class="note">${escapeHtml(deal.note)}</p>
    ${crossStoreHtml(deal)}
    <p><button type="button" class="evidence-button" data-close="1">Close panel</button></p>`;
  if (withScroll) panel.scrollIntoView({ block: 'start' });
}

function render() {
  renderDeals();
  renderDetail();
}

function applyHashState() {
  const params = new URLSearchParams(location.hash.replace(/^#/, ''));
  if (params.has('q')) state.query = params.get('q');
  if (params.has('cat')) state.category = params.get('cat');
  if (params.has('store')) state.store = params.get('store');
  if (params.has('band')) state.band = params.get('band');
  if (params.has('verdict')) state.verdict = params.get('verdict');
  if (params.has('sort')) state.sort = params.get('sort');
  if (params.has('deal')) state.openDealId = params.get('deal');
}

function syncControls() {
  el('search').value = state.query;
  el('filter-category').value = state.category;
  el('filter-store').value = state.store;
  el('filter-band').value = state.band;
  el('filter-verdict').value = state.verdict;
  el('sort').value = state.sort;
}

function bindControls() {
  el('search').addEventListener('input', (event) => {
    state.query = event.target.value;
    renderDeals();
  });
  const bindings = [
    ['filter-category', 'category'],
    ['filter-store', 'store'],
    ['filter-band', 'band'],
    ['filter-verdict', 'verdict'],
    ['sort', 'sort'],
  ];
  for (const [id, key] of bindings) {
    el(id).addEventListener('change', (event) => {
      state[key] = event.target.value;
      renderDeals();
    });
  }
  el('reset-filters').addEventListener('click', () => {
    Object.assign(state, { query: '', category: 'all', store: 'all', band: 'all', verdict: 'all', sort: 'score' });
    syncControls();
    renderDeals();
  });
  document.addEventListener('click', (event) => {
    const opener = event.target.closest('[data-open]');
    if (opener) {
      state.openDealId = opener.dataset.open;
      renderDetail(true);
      return;
    }
    if (event.target.closest('[data-close]')) {
      state.openDealId = null;
      renderDetail();
    }
  });
}

function init() {
  el('dateline').textContent = `${EDITION.dateline} \u00b7 ${EDITION.checkedNote}`;
  fillSelect('filter-category', [...new Set(ALL.map((d) => d.category))].sort(), 'All categories');
  fillSelect('filter-store', [...new Set(ALL.map((d) => d.store))].sort(), 'All stores');
  applyHashState();
  syncControls();
  bindControls();
  renderMasthead();
  render();
}

init();
