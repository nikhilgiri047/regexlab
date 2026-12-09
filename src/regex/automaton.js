// src/regex/automaton.js
// Thompson's construction: regex AST -> NFA with epsilon transitions.
// Output is a plain graph { states, transitions, start, accept } suitable
// for rendering and for epsilon-closure based matching of a subset.

import { parse, walk } from './parser.js';

let _id = 0;
function sid() { return 's' + (_id++); }
export function resetIds() { _id = 0; }

export function buildNFA(pattern) {
  resetIds();
  let ast;
  try { ast = parse(pattern); } catch (e) { return { error: e.message, states: [], transitions: [], start: null, accept: null }; }
  const frag = compile(ast);
  return {
    states: [...frag.states],
    transitions: [...frag.transitions],
    start: frag.start,
    accept: frag.accept,
    error: null,
  };
}

function compile(node) {
  switch (node.type) {
    case 'empty': {
      const s = sid(), a = sid();
      return mk(s, a, [{ from: s, to: a, label: 'ε' }]);
    }
    case 'lit': {
      const s = sid(), a = sid();
      return mk(s, a, [{ from: s, to: a, label: escLabel(node.value) }]);
    }
    case 'dot': {
      const s = sid(), a = sid();
      return mk(s, a, [{ from: s, to: a, label: '.' }]);
    }
    case 'escape': {
      const s = sid(), a = sid();
      return mk(s, a, [{ from: s, to: a, label: '\\' + node.kind }]);
    }
    case 'anchor': {
      const s = sid(), a = sid();
      return mk(s, a, [{ from: s, to: a, label: node.kind }]);
    }
    case 'class': {
      const s = sid(), a = sid();
      const label = classLabel(node);
      return mk(s, a, [{ from: s, to: a, label }]);
    }
    case 'group': case 'look': {
      return compile(node.child);
    }
    case 'seq': {
      // concatenate
      let cur = compile(node.items[0]);
      const allStates = [...cur.states];
      const allTrans = [...cur.transitions];
      let start = cur.start, accept = cur.accept;
      for (let i = 1; i < node.items.length; i++) {
        const next = compile(node.items[i]);
        // epsilon from accept -> next.start
        allTrans.push({ from: accept, to: next.start, label: 'ε' });
        allStates.push(...next.states);
        allTrans.push(...next.transitions);
        accept = next.accept;
      }
      return { start, accept, states: allStates, transitions: allTrans };
    }
    case 'alt': {
      const s = sid(), a = sid();
      const states = [s, a];
      const trans = [];
      for (const b of node.branches) {
        const f = compile(b);
        states.push(...f.states);
        trans.push(...f.transitions);
        trans.push({ from: s, to: f.start, label: 'ε' });
        trans.push({ from: f.accept, to: a, label: 'ε' });
      }
      return { start: s, accept: a, states, transitions: trans };
    }
    case 'quant': {
      const { min, max } = node;
      // Build as: child repeated. For viz simplicity, use standard Thompson for *, +, ?
      // and for general {n,m} unroll up to a cap.
      if (max === Infinity && min === 0) {
        // *
        const s = sid(), a = sid();
        const f = compile(node.child);
        const states = [s, a, ...f.states];
        const trans = [...f.transitions,
          { from: s, to: f.start, label: 'ε' },
          { from: s, to: a, label: 'ε' },
          { from: f.accept, to: f.start, label: 'ε' },
          { from: f.accept, to: a, label: 'ε' },
        ];
        return { start: s, accept: a, states, transitions: trans };
      }
      if (max === Infinity && min === 1) {
        // +
        const s = sid(), a = sid();
        const f = compile(node.child);
        const states = [s, a, ...f.states];
        const trans = [...f.transitions,
          { from: s, to: f.start, label: 'ε' },
          { from: f.accept, to: f.start, label: 'ε' },
          { from: f.accept, to: a, label: 'ε' },
        ];
        return { start: s, accept: a, states, transitions: trans };
      }
      if (min === 0 && max === 1) {
        // ?
        const s = sid(), a = sid();
        const f = compile(node.child);
        const states = [s, a, ...f.states];
        const trans = [...f.transitions,
          { from: s, to: f.start, label: 'ε' },
          { from: s, to: a, label: 'ε' },
          { from: f.accept, to: a, label: 'ε' },
        ];
        return { start: s, accept: a, states, transitions: trans };
      }
      // general {n,m}: unroll (cap m at 6 for viz)
      const capM = Math.min(max === Infinity ? 6 : max, 6);
      // build sequence of min required + optional
      const parts = [];
      for (let i = 0; i < min; i++) parts.push(node.child);
      // optional extras up to capM-min
      const optionalCount = capM - min;
      // We'll build as seq of required then a chain of ? for optionals
      let result;
      if (parts.length === 0 && optionalCount === 0) {
        // {0,0} -> empty
        result = compile({ type: 'empty' });
      } else {
        // required sequence
        let seqNode = parts.length ? { type: 'seq', items: parts.map(c => clone(c)) } : { type: 'empty' };
        // append optional ? groups
        for (let k = 0; k < optionalCount; k++) {
          const q = { type: 'quant', min: 0, max: 1, lazy: node.lazy, possessive: node.possessive, child: clone(node.child) };
          if (seqNode.type === 'empty') seqNode = q;
          else seqNode = { type: 'seq', items: [seqNode, q] };
        }
        result = compile(seqNode);
      }
      return result;
    }
    case 'backref': {
      const s = sid(), a = sid();
      return mk(s, a, [{ from: s, to: a, label: `\\${node.index}` }]);
    }
    default:
      throw new Error('Unknown node type ' + node.type);
  }
}

function mk(start, accept, transitions) {
  const states = [start, accept];
  // include intermediate? transitions reference; states list unique
  const set = new Set(states);
  for (const t of transitions) { set.add(t.from); set.add(t.to); }
  return { start, accept, states: [...set], transitions };
}

function clone(n) { return JSON.parse(JSON.stringify(n)); }
function escLabel(v) {
  if (v === '\n') return '\\n';
  if (v === '\t') return '\\t';
  if (v === ' ') return '␣';
  return v;
}
function classLabel(node) {
  const inner = node.ranges.map(r => {
    if (r.type === 'escape') return '\\' + r.kind;
    if (r.from === r.to) return r.from;
    return `${r.from}-${r.to}`;
  }).join('');
  return node.neg ? `[^${inner}]` : `[${inner}]`;
}
