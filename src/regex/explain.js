// src/regex/explain.js
import { parse, walk } from './parser.js';

export function explain(pattern) {
  let ast;
  try { ast = parse(pattern); } catch (e) { return `Could not parse: ${e.message}`; }
  const parts = describe(ast);
  return parts.join(' ');
}

function describe(node) {
  if (!node) return ['(nothing)'];
  switch (node.type) {
    case 'empty': return ['(empty)'];
    case 'lit': return [`literal "${node.value}"`];
    case 'dot': return ['any character'];
    case 'escape': return [escapeDesc(node.kind)];
    case 'anchor': return [anchorDesc(node.kind)];
    case 'class': return [classDesc(node)];
    case 'group': {
      const inner = describe(node.child).join(' ');
      const name = node.name ? ` named "${node.name}"` : '';
      return [`group${name} (${inner})`];
    }
    case 'look': {
      const inner = describe(node.child).join(' ');
      const dir = node.dir === 'behind' ? 'lookbehind' : 'lookahead';
      const sense = node.sense === 'pos' ? 'positive' : 'negative';
      return [`${sense} ${dir} for ${inner}`];
    }
    case 'seq': {
      const out = [];
      for (const it of node.items) out.push(...describe(it));
      // join with "then"
      return [out.join(', then ')];
    }
    case 'alt': {
      const bs = node.branches.map(b => describe(b).join(' '));
      return [`one of: ${bs.join(' OR ')}`];
    }
    case 'quant': {
      const inner = describe(node.child).join(' ');
      const q = quantDesc(node);
      return [`${inner}, ${q}`];
    }
    case 'backref': return [`backreference to group ${node.index}`];
    default: return [node.type];
  }
}

function escapeDesc(k) {
  return {
    d: 'a digit', D: 'a non-digit',
    w: 'a word character', W: 'a non-word character',
    s: 'whitespace', S: 'non-whitespace',
  }[k] || k;
}
function anchorDesc(k) {
  return {
    '^': 'start of string/line', '$': 'end of string/line',
    '\\b': 'word boundary', '\\B': 'non-word boundary',
    '\\A': 'start of string', '\\Z': 'end of string', '\\z': 'absolute end',
  }[k] || k;
}
function classDesc(node) {
  const inner = node.ranges.map(r => {
    if (r.type === 'escape') return escapeDesc(r.kind);
    if (r.from === r.to) return `"${r.from}"`;
    return `"${r.from}" to "${r.to}"`;
  }).join(', ');
  return (node.neg ? 'any character except ' : 'one of ') + inner;
}
function quantDesc(node) {
  const { min, max, lazy } = node;
  let q;
  if (min === 0 && max === 1) q = 'optional (0 or 1)';
  else if (min === 0 && max === Infinity) q = 'zero or more';
  else if (min === 1 && max === Infinity) q = 'one or more';
  else if (min === max) q = `exactly ${min}`;
  else if (max === Infinity) q = `${min} or more`;
  else q = `between ${min} and ${max}`;
  if (lazy) q += ' (lazy)';
  if (node.possessive) q += ' (possessive)';
  return q;
}
