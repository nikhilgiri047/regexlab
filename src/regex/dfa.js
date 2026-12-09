// src/regex/dfa.js
// Subset construction (NFA -> DFA), partition-refinement minimisation, and
// language-equivalence checking for the regular subset (no backrefs/lookaround).

const DEFAULT_ALPHA = ['a', 'b', '0', '1'];

function collectLiterals(nfa) {
  const set = new Set(DEFAULT_ALPHA);
  for (const t of nfa.transitions) {
    const L = t.label;
    if (L === 'ε') continue;
    if (L.length === 1 && !'[](){}*+?|^$.'.includes(L)) set.add(L);
  }
  return [...set];
}

export function deriveAlphabet(nfas) {
  const set = new Set(DEFAULT_ALPHA);
  for (const nfa of nfas) {
    for (const t of nfa.transitions) {
      if (t.label === 'ε') continue;
      if (t.label.length === 1 && !'[](){}*+?|^$.'.includes(t.label)) set.add(t.label);
    }
  }
  return [...set].sort();
}

function matchesSymbol(label, ch) {
  if (label === 'ε') return false;
  if (label === '.') return true;
  if (label.length === 1 && !'\\'.includes(label[0])) {
    // literal or class? treat single char literal
    if (label === ch) return true;
    return false;
  }
  if (label.startsWith('\\')) {
    const k = label[1];
    if (k === 'd') return /[0-9]/.test(ch);
    if (k === 'D') return !/[0-9]/.test(ch);
    if (k === 'w') return /[A-Za-z0-9_]/.test(ch);
    if (k === 'W') return !/[A-Za-z0-9_]/.test(ch);
    if (k === 's') return /\s/.test(ch);
    if (k === 'S') return !/\s/.test(ch);
    // escaped literal
    return label[1] === ch;
  }
  if (label.startsWith('[')) {
    // parse class roughly
    const neg = label.startsWith('[^');
    const inner = label.slice(neg ? 2 : 1, -1);
    // handle ranges
    let inClass = false;
    let i = 0;
    while (i < inner.length) {
      if (inner[i] === '\\') {
        const k = inner[i + 1];
        let ok = false;
        if (k === 'd') ok = /[0-9]/.test(ch);
        else if (k === 'w') ok = /[A-Za-z0-9_]/.test(ch);
        else if (k === 's') ok = /\s/.test(ch);
        else ok = inner[i + 1] === ch;
        if (ok) { inClass = true; break; }
        i += 2;
        continue;
      }
      // range?
      if (i + 2 < inner.length && inner[i + 1] === '-') {
        const from = inner.charCodeAt(i);
        const to = inner.charCodeAt(i + 2);
        if (ch.charCodeAt(0) >= from && ch.charCodeAt(0) <= to) { inClass = true; break; }
        i += 3;
        continue;
      }
      if (inner[i] === ch) { inClass = true; break; }
      i++;
    }
    return neg ? !inClass : inClass;
  }
  // anchor or other -> no consume
  return false;
}

function epsClosure(nfa, states) {
  const result = new Set(states);
  const stack = [...states];
  while (stack.length) {
    const u = stack.pop();
    for (const t of nfa.transitions) {
      if (t.from === u && t.label === 'ε' && !result.has(t.to)) {
        result.add(t.to);
        stack.push(t.to);
      }
    }
  }
  return result;
}

export function buildDFA(nfa, alphabet) {
  if (nfa.error) return { error: nfa.error };
  const alpha = alphabet || collectLiterals(nfa);
  const startSet = epsClosure(nfa, new Set([nfa.start]));
  // map set -> index
  const stateIndex = new Map();
  const sets = [];
  const indexOf = (s) => {
    const key = [...s].sort().join(',');
    if (stateIndex.has(key)) return stateIndex.get(key);
    const idx = sets.length;
    stateIndex.set(key, idx);
    sets.push(s);
    return idx;
  };
  indexOf(startSet);
  const transitions = []; // list of Map symbol->idx per state, filled lazily
  const accept = new Set();
  // BFS
  const queue = [0];
  const visited = new Set([0]);
  // ensure transitions array sized
  const trans = [];
  while (queue.length) {
    const idx = queue.shift();
    const s = sets[idx];
    // accept?
    let isAccept = false;
    for (const st of s) if (st === nfa.accept) { isAccept = true; break; }
    if (isAccept) accept.add(idx);
    const row = new Map();
    for (const sym of alpha) {
      const nextStates = new Set();
      for (const st of s) {
        for (const t of nfa.transitions) {
          if (t.from === st && t.label !== 'ε' && matchesSymbol(t.label, sym)) {
            nextStates.add(t.to);
          }
        }
      }
      if (nextStates.size === 0) {
        row.set(sym, -1); // dead
      } else {
        const closure = epsClosure(nfa, nextStates);
        const ni = indexOf(closure);
        row.set(sym, ni);
        if (!visited.has(ni)) { visited.add(ni); queue.push(ni); }
      }
    }
    trans[idx] = row;
  }
  // add dead state if any -1
  let hasDead = trans.some(row => [...row.values()].includes(-1));
  if (hasDead) {
    const deadIdx = sets.length;
    sets.push(new Set());
    trans[deadIdx] = new Map();
    for (const sym of alpha) trans[deadIdx].set(sym, deadIdx);
    // fix -1 entries
    for (let i = 0; i < trans.length; i++) {
      if (!trans[i]) continue;
      for (const sym of alpha) {
        if (trans[i].get(sym) === -1) trans[i].set(sym, deadIdx);
      }
    }
  }
  return {
    error: null,
    alphabet: alpha,
    states: sets.map((s, i) => ({ id: i, nfaStates: [...s] })),
    transitions: trans.map((row, i) => ({ from: i, map: Object.fromEntries(row) })),
    start: 0,
    accept: [...accept],
    // helper maps
    _trans: trans,
    _accept: accept,
  };
}

export function minimizeDFA(dfa) {
  if (dfa.error) return dfa;
  const alpha = dfa.alphabet;
  const n = dfa.states.length;
  const trans = dfa._trans;
  const accept = dfa._accept;
  // partition: accept vs non-accept
  const partition = new Array(n);
  for (let i = 0; i < n; i++) partition[i] = accept.has(i) ? 1 : 0;
  // refine
  let changed = true;
  while (changed) {
    changed = false;
    // group states by (partition, transitions' partition)
    const sig = (i) => {
      const parts = [partition[i]];
      for (const sym of alpha) {
        const j = trans[i].get(sym);
        parts.push(partition[j]);
      }
      return parts.join('|');
    };
    const newPart = new Map();
    const newPartition = new Array(n);
    let nextId = 0;
    const idOf = (s) => {
      if (!newPart.has(s)) { newPart.set(s, nextId++); }
      return newPart.get(s);
    };
    for (let i = 0; i < n; i++) {
      const s = sig(i);
      const id = idOf(s);
      if (id !== partition[i]) changed = true;
      newPartition[i] = id;
    }
    for (let i = 0; i < n; i++) partition[i] = newPartition[i];
  }
  // build minimized dfa
  const numParts = new Set(partition).size;
  // map old state -> new
  const oldToNew = partition;
  const newAccept = new Set();
  for (const a of accept) newAccept.add(oldToNew[a]);
  const newTrans = [];
  for (let p = 0; p < numParts; p++) {
    // find a representative old state
    const rep = partition.indexOf(p);
    const row = new Map();
    for (const sym of alpha) {
      const j = trans[rep].get(sym);
      row.set(sym, oldToNew[j]);
    }
    newTrans.push(row);
  }
  const newStates = [];
  for (let p = 0; p < numParts; p++) {
    newStates.push({ id: p, nfaStates: [] });
  }
  return {
    error: null,
    alphabet: alpha,
    states: newStates,
    transitions: newTrans.map((row, i) => ({ from: i, map: Object.fromEntries(row) })),
    start: oldToNew[dfa.start],
    accept: [...newAccept],
    _trans: newTrans,
    _accept: newAccept,
    minimized: true,
  };
}

export function dfaEquivalent(a, b) {
  // build common alphabet
  const alpha = deriveAlphabet([a._nfa, b._nfa].filter(Boolean));
  // rebuild both dfas over common alpha if needed; here assume provided dfas already over compatible alpha
  // We'll rebuild from nfa if available
  return null;
}

export function equivalentPatterns(nfaA, nfaB) {
  const alpha = deriveAlphabet([nfaA, nfaB]);
  const dfaA = minimizeDFA(buildDFA(nfaA, alpha));
  const dfaB = minimizeDFA(buildDFA(nfaB, alpha));
  // isomorphism check via BFS
  if (dfaA.states.length !== dfaB.states.length) return { equivalent: false, reason: 'state count differs' };
  if (dfaA.accept.length !== dfaB.accept.length) return { equivalent: false, reason: 'accept count differs' };
  // map start->start
  const mapAtoB = new Map();
  const queue = [[dfaA.start, dfaB.start]];
  mapAtoB.set(dfaA.start, dfaB.start);
  const visited = new Set([dfaA.start]);
  while (queue.length) {
    const [sa, sb] = queue.shift();
    // accept status must match
    if (dfaA._accept.has(sa) !== dfaB._accept.has(sb)) {
      return { equivalent: false, reason: 'accept status mismatch' };
    }
    for (const sym of alpha) {
      const na = dfaA._trans[sa].get(sym);
      const nb = dfaB._trans[sb].get(sym);
      if (mapAtoB.has(na)) {
        if (mapAtoB.get(na) !== nb) return { equivalent: false, reason: 'transition mismatch' };
      } else {
        mapAtoB.set(na, nb);
        visited.add(na);
        queue.push([na, nb]);
      }
    }
  }
  return { equivalent: true, reason: 'minimal DFAs are isomorphic', states: dfaA.states.length };
}
