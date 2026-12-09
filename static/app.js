// static/app.js
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

const state = {
  pattern: '',
  flags: 'g',
  text: '',
  tests: [],
  theme: localStorage.getItem('theme') || 'dark',
};

document.documentElement.dataset.theme = state.theme;

// ---------- theme ----------
$('#themeToggle').addEventListener('click', () => {
  state.theme = state.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = state.theme;
  localStorage.setItem('theme', state.theme);
});

// ---------- tabs ----------
$$('.tab').forEach(t => t.addEventListener('click', () => {
  $$('.tab').forEach(x => x.classList.remove('active'));
  t.classList.add('active');
  $$('.panel').forEach(p => p.classList.remove('active'));
  $('#panel-' + t.dataset.tab).classList.add('active');
  if (t.dataset.tab === 'automaton') renderAutomaton();
  if (t.dataset.tab === 'dfa') renderDFA();
  if (t.dataset.tab === 'redos') renderRedos();
  if (t.dataset.tab === 'explain') renderExplain();
  if (t.dataset.tab === 'equivalence') renderEqDefaults();
}));

// ---------- pattern inputs ----------
const patternInput = $('#pattern');
const flagsInput = $('#flags');
const testText = $('#testText');

function getPattern() { return patternInput.value; }
function getFlags() { return flagsInput.value || ''; }

let debounceTimer = null;
function debounce(fn, ms = 250) {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(fn, ms);
}

patternInput.addEventListener('input', () => { state.pattern = getPattern(); debounce(refreshAll); });
flagsInput.addEventListener('input', () => { state.flags = getFlags(); debounce(refreshAll); });
testText.addEventListener('input', () => { state.text = testText.value; debounce(refreshMatch); });

document.addEventListener('keydown', (e) => {
  if (e.key === '/' && document.activeElement !== patternInput) { e.preventDefault(); patternInput.focus(); }
  if (e.key === 'Escape') { patternInput.value = ''; state.pattern = ''; refreshAll(); }
});

// ---------- API helper ----------
async function api(path, body) {
  const res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return res.json();
}

// ---------- refresh ----------
async function refreshAll() {
  const p = getPattern();
  state.pattern = p;
  state.flags = getFlags();
  // parse status
  try {
    const pr = await api('/api/parse', { pattern: p });
    if (pr.ok) {
      $('#parseStatus').textContent = 'valid';
      $('#parseStatus').className = 'pill ok';
      $('#groupCount').textContent = 'groups: ' + pr.groupCount;
    } else {
      $('#parseStatus').textContent = 'error';
      $('#parseStatus').className = 'pill bad';
      $('#groupCount').textContent = 'groups: -';
    }
  } catch (e) {
    $('#parseStatus').textContent = 'offline?';
    $('#parseStatus').className = 'pill bad';
  }
  await refreshMatch();
}

async function refreshMatch() {
  const p = getPattern();
  const f = getFlags();
  const text = testText.value;
  const hl = $('#highlighted');
  const list = $('#matchesList');
  try {
    const r = await api('/api/match', { pattern: p, flags: f, text });
    if (r.error) {
      hl.textContent = r.error;
      list.innerHTML = `<div class="muted">${escapeHtml(r.error)}</div>`;
      $('#matchCount').textContent = 'matches: -';
      return;
    }
    // build highlighted
    const ranges = r.matches.map(m => ({ start: m.index, end: m.index + m.length }));
    hl.innerHTML = renderHighlighted(text, ranges);
    // list
    list.innerHTML = r.matches.length ? r.matches.map((m, i) => `
      <div class="match-item">
        <div><span class="idx">#${i + 1}</span> <span class="pos">@${m.index}..${m.index + m.length}</span></div>
        <div class="val">${escapeHtml(m.value)}</div>
        ${m.groups && m.groups.length ? `<div class="groups">groups: ${m.groups.map((g, gi) => `$${gi + 1}=${escapeHtml(g ?? '')}`).join(', ')}</div>` : ''}
        ${m.named ? `<div class="groups">named: ${Object.entries(m.named).map(([k, v]) => `${k}=${escapeHtml(v ?? '')}`).join(', ')}</div>` : ''}
      </div>
    `).join('') : '<div class="muted">no matches</div>';
    $('#matchCount').textContent = 'matches: ' + r.matches.length;
  } catch (e) {
    hl.textContent = 'error';
  }
}

function renderHighlighted(text, ranges) {
  if (!text) return '';
  // sort ranges
  const sorted = [...ranges].sort((a, b) => a.start - b.start);
  let out = '';
  let i = 0;
  for (const r of sorted) {
    if (r.start < i) continue;
    out += escapeHtml(text.slice(i, r.start));
    out += `<span class="hl-match">${escapeHtml(text.slice(r.start, r.end))}</span>`;
    i = r.end;
  }
  out += escapeHtml(text.slice(i));
  return out;
}

function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// ---------- automaton ----------
async function renderAutomaton() {
  const wrap = $('#automatonWrap');
  const svg = $('#automatonSvg');
  const meta = $('#automatonMeta');
  try {
    const nfa = await api('/api/automaton', { pattern: getPattern() });
    if (nfa.error) { meta.textContent = 'Parse error: ' + nfa.error; svg.innerHTML = ''; return; }
    meta.textContent = `${nfa.states.length} states, ${nfa.transitions.length} transitions`;
    drawNFA(svg, nfa);
  } catch (e) {
    meta.textContent = 'error';
  }
}

function drawNFA(svg, nfa) {
  svg.innerHTML = '';
  const ns = 'http://www.w3.org/2000/svg';
  // defs arrow
  const defs = document.createElementNS(ns, 'defs');
  const marker = document.createElementNS(ns, 'marker');
  marker.setAttribute('id', 'arrow');
  marker.setAttribute('viewBox', '0 0 10 10');
  marker.setAttribute('refX', '9');
  marker.setAttribute('refY', '5');
  marker.setAttribute('markerWidth', '6');
  marker.setAttribute('markerHeight', '6');
  marker.setAttribute('orient', 'auto-start-reverse');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', 'M 0 0 L 10 5 L 0 10 z');
  path.setAttribute('fill', 'var(--text-dim)');
  marker.appendChild(path);
  defs.appendChild(marker);
  svg.appendChild(defs);

  if (!nfa.states.length) return;

  // layout: BFS levels
  const adj = new Map();
  for (const s of nfa.states) adj.set(s, []);
  for (const t of nfa.transitions) adj.get(t.from)?.push(t.to);
  const level = new Map();
  const visited = new Set();
  const queue = [nfa.start];
  level.set(nfa.start, 0);
  visited.add(nfa.start);
  while (queue.length) {
    const u = queue.shift();
    for (const v of adj.get(u) || []) {
      if (!visited.has(v)) {
        visited.add(v);
        level.set(v, level.get(u) + 1);
        queue.push(v);
      }
    }
  }
  // assign x/y
  const byLevel = new Map();
  for (const s of nfa.states) {
    const L = level.get(s) ?? 0;
    if (!byLevel.has(L)) byLevel.set(L, []);
    byLevel.get(L).push(s);
  }
  const pos = new Map();
  const levelCount = byLevel.size || 1;
  const width = Math.max(800, levelCount * 110);
  svg.setAttribute('viewBox', `0 0 ${width} ${Math.max(300, 60 * maxLevelSize(byLevel))}`);
  const vb = svg.viewBox.baseVal;
  for (const [L, states] of byLevel) {
    const x = 60 + L * 110;
    states.forEach((s, idx) => {
      const total = states.length;
      const y = (vb.height / (total + 1)) * (idx + 1);
      pos.set(s, { x, y });
    });
  }

  // draw transitions
  for (const t of nfa.transitions) {
    const a = pos.get(t.from), b = pos.get(t.to);
    if (!a || !b) continue;
    const line = document.createElementNS(ns, 'path');
    let d;
    if (t.from === t.to) {
      d = `M ${a.x} ${a.y - 14} A 14 14 0 1 1 ${a.x + 0.1} ${a.y - 14}`;
    } else {
      d = `M ${a.x + 16} ${a.y} C ${a.x + 40} ${a.y}, ${b.x - 40} ${b.y}, ${b.x - 16} ${b.y}`;
    }
    line.setAttribute('d', d);
    line.setAttribute('class', 'trans-line' + (t.label === 'ε' ? ' trans-eps' : ''));
    svg.appendChild(line);
    // label
    const midX = (a.x + b.x) / 2;
    const midY = (a.y + b.y) / 2 - 6;
    const txt = document.createElementNS(ns, 'text');
    txt.setAttribute('x', midX);
    txt.setAttribute('y', midY);
    txt.setAttribute('class', 'trans-label');
    txt.textContent = t.label;
    svg.appendChild(txt);
  }
  // draw states
  for (const s of nfa.states) {
    const p = pos.get(s);
    if (!p) continue;
    const g = document.createElementNS(ns, 'g');
    const circle = document.createElementNS(ns, 'circle');
    circle.setAttribute('cx', p.x);
    circle.setAttribute('cy', p.y);
    circle.setAttribute('r', 16);
    circle.setAttribute('class', 'state-circle' + (s === nfa.accept ? ' state-accept' : ''));
    g.appendChild(circle);
    const txt = document.createElementNS(ns, 'text');
    txt.setAttribute('x', p.x);
    txt.setAttribute('y', p.y);
    txt.setAttribute('class', 'state-text');
    txt.textContent = s;
    g.appendChild(txt);
    svg.appendChild(g);
  }
  // start marker
  const sp = pos.get(nfa.start);
  if (sp) {
    const arrow = document.createElementNS(ns, 'text');
    arrow.setAttribute('x', sp.x - 30);
    arrow.setAttribute('y', sp.y + 4);
    arrow.setAttribute('fill', 'var(--accent)');
    arrow.setAttribute('font-size', '16');
    arrow.textContent = '→';
    svg.appendChild(arrow);
  }
}

function maxLevelSize(byLevel) {
  let m = 1;
  for (const v of byLevel.values()) m = Math.max(m, v.length);
  return m;
}

// ---------- redos ----------
async function renderRedos() {
  const p = getPattern();
  try {
    const r = await api('/api/redos', { pattern: p, mode: $('#engineMode').value });
    const score = r.risk || 0;
    $('#riskScore').textContent = score;
    const circ = $('#gaugeFg');
    const C = 2 * Math.PI * 52;
    circ.style.strokeDasharray = C;
    circ.style.strokeDashoffset = C * (1 - score / 100);
    const color = score >= 70 ? 'var(--bad)' : score >= 40 ? 'var(--warn)' : 'var(--good)';
    circ.style.stroke = color;
    $('#complexity').textContent = r.complexity || 'linear';
    const findings = $('#findings');
    findings.innerHTML = (r.findings || []).map(f => `<li class="${f.kind.includes('exponential') ? 'exponential' : f.kind.includes('polynomial') || f.kind.includes('broad') ? 'polynomial' : ''}">${escapeHtml(f.kind)} — ${escapeHtml(f.detail)}</li>`).join('') || '<li class="">no risky constructs detected</li>';
    $('#attackStr').textContent = r.attack || '(none)';
    $('#suggestion').textContent = r.suggestion || '(no safe rewrite suggested)';
    $('#applySuggestion').disabled = !r.suggestion;
    $('#applySuggestion').onclick = () => {
      if (r.suggestion) { patternInput.value = r.suggestion; state.pattern = r.suggestion; refreshAll(); renderRedos(); }
    };
  } catch (e) {}
}

$('#engineMode').addEventListener('change', () => renderRedos());
$('#runProof').addEventListener('click', async () => {
  const p = getPattern();
  const sug = $('#suggestion').textContent;
  const suggestion = (sug && sug !== '(no safe rewrite suggested)') ? sug : null;
  const mode = $('#engineMode').value;
  $('#proofStatus').textContent = 'running...';
  try {
    const r = await api('/api/prove', { pattern: p, suggestion, mode });
    if (r.error) { $('#proofStatus').textContent = r.error; return; }
    drawProof('#proofCanvasOrig', r.results, '#f87171');
    if (r.suggestionResults) drawProof('#proofCanvasSug', r.suggestionResults, '#34d399');
    else clearCanvas('#proofCanvasSug');
    // table
    const tbody = $('#proofTable tbody');
    const maxLen = Math.max(r.results.length, (r.suggestionResults || []).length);
    let html = '';
    for (let i = 0; i < maxLen; i++) {
      const a = r.results[i];
      const b = (r.suggestionResults || [])[i];
      html += `<tr><td>${a ? a.len : (b ? b.len : '')}</td><td>${a ? a.ms : ''}</td><td>${b ? b.ms : ''}</td></tr>`;
    }
    tbody.innerHTML = html;
    $('#proofStatus').textContent = `done — ${r.results.length} samples`;
  } catch (e) {
    $('#proofStatus').textContent = 'error';
  }
});

function drawProof(sel, data, color) {
  const canvas = $(sel);
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  if (!data || !data.length) return;
  const maxMs = Math.max(...data.map(d => d.ms), 1);
  const pad = 20;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  data.forEach((d, i) => {
    const x = pad + (i / (data.length - 1 || 1)) * (w - pad * 2);
    const y = h - pad - (d.ms / maxMs) * (h - pad * 2);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.stroke();
  // axes
  ctx.strokeStyle = 'rgba(120,140,200,0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad, pad); ctx.lineTo(pad, h - pad); ctx.lineTo(w - pad, h - pad);
  ctx.stroke();
}
function clearCanvas(sel) {
  const canvas = $(sel);
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
}

// ---------- explain ----------
async function renderExplain() {
  try {
    const r = await api('/api/explain', { pattern: getPattern() });
    $('#explainText').textContent = r.text;
  } catch (e) {}
}

// ---------- tests ----------
$('#addTest').addEventListener('click', () => {
  state.tests.push({ pattern: getPattern(), text: '', expected: true });
  renderTests();
});
$('#addCase').addEventListener('click', () => {
  // add current text as a test case expecting match
  state.tests.push({ pattern: getPattern(), text: testText.value, expected: true });
  renderTests();
  // switch to tests tab
  document.querySelector('.tab[data-tab="tests"]').click();
});

function renderTests() {
  const list = $('#testsList');
  list.innerHTML = state.tests.map((t, i) => `
    <div class="test-item" data-i="${i}">
      <input class="t-pattern" value="${escapeAttr(t.pattern)}" placeholder="pattern" />
      <input class="t-text" value="${escapeAttr(t.text)}" placeholder="text" />
      <select class="t-expected">
        <option value="match" ${t.expected ? 'selected' : ''}>should match</option>
        <option value="nomatch" ${!t.expected ? 'selected' : ''}>should not match</option>
      </select>
      <span class="status pending" data-status="${i}">pending</span>
    </div>
  `).join('');
  // wire inputs
  list.querySelectorAll('.test-item').forEach((el, i) => {
    el.querySelector('.t-pattern').addEventListener('input', (e) => { state.tests[i].pattern = e.target.value; });
    el.querySelector('.t-text').addEventListener('input', (e) => { state.tests[i].text = e.target.value; });
    el.querySelector('.t-expected').addEventListener('change', (e) => { state.tests[i].expected = e.target.value === 'match'; });
  });
}

$('#runTests').addEventListener('click', async () => {
  for (let i = 0; i < state.tests.length; i++) {
    const t = state.tests[i];
    const statusEl = document.querySelector(`[data-status="${i}"]`);
    statusEl.textContent = '...';
    statusEl.className = 'status pending';
    try {
      const r = await api('/api/match', { pattern: t.pattern, flags: '', text: t.text });
      const matched = (r.matches || []).length > 0;
      const pass = matched === t.expected;
      statusEl.textContent = pass ? 'PASS' : 'FAIL';
      statusEl.className = 'status ' + (pass ? 'pass' : 'fail');
    } catch (e) {
      statusEl.textContent = 'ERR';
      statusEl.className = 'status fail';
    }
  }
});

function escapeAttr(s) {
  return String(s).replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

// ---------- dfa ----------
async function renderDFA() {
  const svg = $('#dfaSvg');
  const meta = $('#dfaMeta');
  try {
    const d = await api('/api/dfa', { pattern: getPattern() });
    if (d.error) { meta.textContent = 'Error: ' + d.error; svg.innerHTML = ''; return; }
    meta.textContent = `${d.states} states (minimised), alphabet: ${d.alphabet.join(', ')}`;
    // convert to nfa-like for drawing
    const nfaLike = { states: Array.from({ length: d.states }, (_, i) => 'd' + i), transitions: [], start: 'd' + d.start, accept: new Set(d.accept.map(x => 'd' + x)) };
    // transitions
    for (const t of d.transitions) {
      for (const [sym, to] of Object.entries(t.map)) {
        nfaLike.transitions.push({ from: 'd' + t.from, to: 'd' + to, label: sym });
      }
    }
    // adapt drawNFA to accept string states
    drawDFA(svg, { states: nfaLike.states, transitions: nfaLike.transitions, start: nfaLike.start, accept: nfaLike.accept });
  } catch (e) { meta.textContent = 'error'; }
}

function drawDFA(svg, dfa) {
  svg.innerHTML = '';
  const ns = 'http://www.w3.org/2000/svg';
  const defs = document.createElementNS(ns, 'defs');
  const marker = document.createElementNS(ns, 'marker');
  marker.setAttribute('id', 'arrow2');
  marker.setAttribute('viewBox', '0 0 10 10');
  marker.setAttribute('refX', '9'); marker.setAttribute('refY', '5');
  marker.setAttribute('markerWidth', '6'); marker.setAttribute('markerHeight', '6');
  marker.setAttribute('orient', 'auto-start-reverse');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', 'M 0 0 L 10 5 L 0 10 z');
  path.setAttribute('fill', 'var(--text-dim)');
  marker.appendChild(path); defs.appendChild(marker); svg.appendChild(defs);
  const states = dfa.states;
  if (!states.length) return;
  // layout by index grid
  const cols = Math.ceil(Math.sqrt(states.length));
  const rows = Math.ceil(states.length / cols);
  const pos = new Map();
  const W = Math.max(600, cols * 120);
  const H = Math.max(300, rows * 100);
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  states.forEach((s, i) => {
    const col = i % cols, row = Math.floor(i / cols);
    pos.set(s, { x: 60 + col * 120, y: 60 + row * 100 });
  });
  // transitions (combine parallel labels)
  const grouped = new Map();
  for (const t of dfa.transitions) {
    const key = t.from + '->' + t.to;
    if (!grouped.has(key)) grouped.set(key, { from: t.from, to: t.to, labels: [] });
    grouped.get(key).labels.push(t.label);
  }
  for (const g of grouped.values()) {
    const a = pos.get(g.from), b = pos.get(g.to);
    if (!a || !b) continue;
    const line = document.createElementNS(ns, 'path');
    let dstr;
    if (g.from === g.to) dstr = `M ${a.x} ${a.y - 18} A 18 18 0 1 1 ${a.x + 0.1} ${a.y - 18}`;
    else dstr = `M ${a.x + 18} ${a.y} C ${a.x + 50} ${a.y}, ${b.x - 50} ${b.y}, ${b.x - 18} ${b.y}`;
    line.setAttribute('d', dstr);
    line.setAttribute('class', 'trans-line');
    svg.appendChild(line);
    const txt = document.createElementNS(ns, 'text');
    txt.setAttribute('x', (a.x + b.x) / 2);
    txt.setAttribute('y', (a.y + b.y) / 2 - 8);
    txt.setAttribute('class', 'trans-label');
    txt.textContent = g.labels.join(',');
    svg.appendChild(txt);
  }
  for (const s of states) {
    const p = pos.get(s);
    const g = document.createElementNS(ns, 'g');
    const circle = document.createElementNS(ns, 'circle');
    circle.setAttribute('cx', p.x); circle.setAttribute('cy', p.y); circle.setAttribute('r', 18);
    circle.setAttribute('class', 'state-circle' + (dfa.accept.has(s) ? ' state-accept' : ''));
    g.appendChild(circle);
    const txt = document.createElementNS(ns, 'text');
    txt.setAttribute('x', p.x); txt.setAttribute('y', p.y);
    txt.setAttribute('class', 'state-text');
    txt.textContent = s.replace('d','');
    g.appendChild(txt);
    svg.appendChild(g);
  }
  const sp = pos.get(dfa.start);
  if (sp) {
    const arrow = document.createElementNS(ns, 'text');
    arrow.setAttribute('x', sp.x - 32); arrow.setAttribute('y', sp.y + 4);
    arrow.setAttribute('fill', 'var(--accent)'); arrow.setAttribute('font-size', '16');
    arrow.textContent = '→';
    svg.appendChild(arrow);
  }
}

// ---------- equivalence ----------
function renderEqDefaults() {
  $('#eqA').value = $('#eqA').value || getPattern();
}
$('#runEq').addEventListener('click', async () => {
  const a = $('#eqA').value, b = $('#eqB').value;
  const res = $('#eqResult');
  res.textContent = 'checking...';
  try {
    const r = await api('/api/equivalent', { patternA: a, patternB: b });
    if (r.error) { res.textContent = 'Error: ' + r.error; return; }
    res.textContent = r.equivalent ? `Equivalent ✓ (${r.states} states)` : `Not equivalent: ${r.reason}`;
    res.style.color = r.equivalent ? 'var(--good)' : 'var(--bad)';
  } catch (e) { res.textContent = 'error'; }
});

// initial
refreshAll();
renderTests();
