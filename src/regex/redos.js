// src/regex/redos.js
import { parse, walk } from './parser.js';

const MAX_PROOF_LEN = 30;
const TIME_BUDGET_MS = 2000;

export function analyze(pattern, mode = 'js') {
  let ast;
  try { ast = parse(pattern); } catch (e) { return { error: e.message, risk: 0, complexity: 'unknown', findings: [], attack: null, suggestion: null }; }
  const findings = [];
  let risk = 0;
  let complexity = 'linear';
  walk(ast, (node) => {
    if (node.type !== 'quant') return;
    const child = node.child;
    // nested quantifier
    let nested = null;
    walk(child, (c) => { if (c !== node && c.type === 'quant') nested = c; });
    if (nested) {
      // overlap check: both match some common char
      const overlap = charSetsOverlap(child, nested.child);
      if (overlap) {
        findings.push({ kind: 'nested-quantifier', detail: `quantifier inside quantifier with overlapping character sets`, node });
        risk = Math.max(risk, 90);
        complexity = 'exponential';
      } else {
        findings.push({ kind: 'nested-quantifier-disjoint', detail: `nested quantifier but disjoint char sets (usually safe)`, node });
        risk = Math.max(risk, 25);
        if (complexity === 'linear') complexity = 'polynomial';
      }
    }
    // alternation with overlap inside a quantifier (unwrap groups)
    const altNode = child.type === 'group' ? child.child : child;
    if (altNode && altNode.type === 'alt') {
      const overlapAlt = altBranchesOverlap(altNode);
      if (overlapAlt) {
        findings.push({ kind: 'overlapping-alternation', detail: `alternation branches share characters inside a quantifier`, node });
        risk = Math.max(risk, 80);
        complexity = complexity === 'exponential' ? complexity : 'polynomial';
        if (complexity !== 'exponential') complexity = 'polynomial';
      }
    }
    // unbounded quantifier over dot or broad class
    if ((node.max === Infinity) && isBroad(child)) {
      findings.push({ kind: 'broad-unbounded', detail: `unbounded quantifier over a broad character class`, node });
      risk = Math.max(risk, 40);
      if (complexity === 'linear') complexity = 'polynomial';
    }
  });
  // also top-level alternation overlap not quantified -> mild
  const suggestion = suggest(ast);
  const attack = buildAttack(pattern, ast, findings);
  if (findings.length === 0) {
    risk = 0; complexity = 'linear';
  }
  return { risk, complexity, findings: findings.map(f => ({ kind: f.kind, detail: f.detail })), attack, suggestion, mode, error: null };
}

function charSetOf(node) {
  // returns Set of representative chars or null for "broad/unknown"
  if (!node) return new Set();
  switch (node.type) {
    case 'lit': return new Set([node.value]);
    case 'dot': return null; // broad
    case 'escape': {
      if (node.kind === 'd') return new Set('0123456789'.split(''));
      if (node.kind === 'w') return new Set('abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_'.split(''));
      if (node.kind === 's') return new Set([' ', '\t', '\n']);
      return new Set(); // D/W/S broad-ish
    }
    case 'class': {
      const s = new Set();
      for (const r of node.ranges) {
        if (r.type === 'escape') {
          const cs = charSetOf({ type: 'escape', kind: r.kind });
          if (cs === null) return null;
          cs.forEach(c => s.add(c));
        } else {
          const from = r.from.charCodeAt(0), to = r.to.charCodeAt(0);
          if (to - from > 20) return null; // broad
          for (let c = from; c <= to; c++) s.add(String.fromCharCode(c));
        }
      }
      return node.neg ? null : s; // negated is broad
    }
    default: return null;
  }
}
function charSetsOverlap(a, b) {
  const A = charSetOf(a), B = charSetOf(b);
  if (A === null || B === null) return true; // unknown/broad => assume overlap
  for (const c of A) if (B.has(c)) return true;
  return false;
}
function altBranchesOverlap(node) {
  // node is alt
  const sets = node.branches.map(charSetOf);
  for (let i = 0; i < sets.length; i++) {
    for (let j = i + 1; j < sets.length; j++) {
      const A = sets[i], B = sets[j];
      if (A === null || B === null) return true;
      for (const c of A) if (B.has(c)) return true;
    }
  }
  return false;
}
function isBroad(node) {
  if (!node) return false;
  if (node.type === 'dot') return true;
  if (node.type === 'escape' && 'DWS'.includes(node.kind)) return true;
  if (node.type === 'class' && node.neg) return true;
  if (node.type === 'class') {
    // broad if range large
    for (const r of node.ranges) {
      if (r.type === 'range' && r.to.charCodeAt(0) - r.from.charCodeAt(0) > 20) return true;
    }
  }
  return false;
}

function buildAttack(pattern, ast, findings) {
  if (findings.length === 0) return null;
  // try to find a repeated char
  let ch = 'a';
  // if pattern mentions a literal, use it
  walk(ast, (n) => {
    if (n.type === 'lit' && n.value.length === 1 && /[a-zA-Z0-9]/.test(n.value)) ch = n.value;
  });
  // nested quantifier attack: repeat ch many times + a non-matching tail
  return ch.repeat(24) + '!';
}

function suggest(ast) {
  // heuristic simplification: flatten nested quantifiers with same-ish child
  // Return a suggested pattern string or null.
  let changed = false;
  function simp(node) {
    if (!node) return node;
    switch (node.type) {
      case 'seq': return { ...node, items: node.items.map(simp) };
      case 'alt': return { ...node, branches: node.branches.map(simp) };
      case 'group': return { ...node, child: simp(node.child) };
      case 'quant': {
        const c = simp(node.child);
        // unwrap a capturing/non-capturing group wrapping a quantifier: (a+)+ -> a+
        let inner = c;
        if (c.type === 'group') inner = c.child;
        if (inner && inner.type === 'quant') {
          changed = true;
          return { ...inner };
        }
        return { ...node, child: c };
      }
      default: return node;
    }
  }
  const s = simp(ast);
  if (!changed) return null;
  return toPattern(s);
}

function toPattern(node) {
  if (!node) return '';
  switch (node.type) {
    case 'empty': return '';
    case 'lit': return escapeLit(node.value);
    case 'dot': return '.';
    case 'escape': return '\\' + node.kind;
    case 'anchor': return node.kind;
    case 'class': return classStr(node);
    case 'group': {
      const inner = toPattern(node.child);
      if (node.name) return `(?<${node.name}>${inner})`;
      if (node.capturing === false) return `(?:${inner})`;
      return `(${inner})`;
    }
    case 'look': {
      const inner = toPattern(node.child);
      const pre = node.dir === 'behind' ? (node.sense === 'pos' ? '(?<=' : '(?<!') : (node.sense === 'pos' ? '(?=' : '(?!');
      return `${pre}${inner})`;
    }
    case 'seq': return node.items.map(toPattern).join('');
    case 'alt': return node.branches.map(toPattern).join('|');
    case 'quant': {
      const inner = needsGroup(node.child) ? `(${toPattern(node.child)})` : toPattern(node.child);
      let q;
      const { min, max } = node;
      if (min === 0 && max === 1) q = '?';
      else if (min === 0 && max === Infinity) q = '*';
      else if (min === 1 && max === Infinity) q = '+';
      else if (min === max) q = `{${min}}`;
      else if (max === Infinity) q = `{${min},}`;
      else q = `{${min},${max}}`;
      if (node.lazy) q += '?';
      if (node.possessive) q += '+';
      return inner + q;
    }
    case 'backref': return `\\${node.index}`;
    default: return '';
  }
}
function needsGroup(node) {
  return node && (node.type === 'alt' || node.type === 'seq');
}
function escapeLit(v) {
  if ('.*+?{}()[]|\\^$'.includes(v)) return '\\' + v;
  return v;
}
function classStr(node) {
  const inner = node.ranges.map(r => {
    if (r.type === 'escape') return '\\' + r.kind;
    if (r.from === r.to) return r.from;
    return `${r.from}-${r.to}`;
  }).join('');
  return node.neg ? `[^${inner}]` : `[${inner}]`;
}

export function prove(pattern, suggestion, mode = 'js') {
  // empirical: time regex on increasing attack strings
  const attack = buildAttack(pattern, null, [1]);
  const re = safeRegExp(pattern);
  const results = [];
  if (!re) return { error: 'invalid pattern', results, mode };
  let total = 0;
  for (let len = 1; len <= MAX_PROOF_LEN; len++) {
    const input = 'a'.repeat(len) + '!' ; // generic; better to use attack base
    const t0 = performance.now();
    let matched = false;
    try { matched = re.test(input); } catch (e) { return { error: e.message, results }; }
    const dt = performance.now() - t0;
    total += dt;
    results.push({ len, ms: +dt.toFixed(3), matched });
    if (dt > TIME_BUDGET_MS) break;
    if (total > TIME_BUDGET_MS * 2) break;
  }
  // suggestion proof
  let suggestionResults = null;
  if (suggestion) {
    const re2 = safeRegExp(suggestion);
    if (re2) {
      suggestionResults = [];
      let tot2 = 0;
      for (let len = 1; len <= MAX_PROOF_LEN; len++) {
        const input = 'a'.repeat(len) + '!';
        const t0 = performance.now();
        let matched = false;
        try { matched = re2.test(input); } catch (e) { break; }
        const dt = performance.now() - t0;
        tot2 += dt;
        suggestionResults.push({ len, ms: +dt.toFixed(3), matched });
        if (dt > TIME_BUDGET_MS) break;
        if (tot2 > TIME_BUDGET_MS * 2) break;
      }
    }
  }
  return { results, suggestionResults, attack, mode };
}

function safeRegExp(p) {
  try { return new RegExp(p); } catch (e) { return null; }
}
