// src/regex/parser.js
// Recursive-descent parser for a practical subset of regular expressions.
// Produces an AST consumed by automaton.js, redos.js and explain.js.
//
// Supported:
//   literals (escaped or plain), ., \d \w \s \D \W \S
//   character classes [..] with ranges, negation, escapes
//   groups ( ), (?: ), (?<name> ), (?= ), (?! ), (?<= ), (?<! )
//   quantifiers *, +, ?, {n}, {n,}, {n,m} with lazy (? suffix) and possessive (+ suffix)
//   alternation |
//   anchors ^ $ \b \B
//   backreferences \1..\9 (recorded, not expanded in automaton)

export function parse(pattern) {
  const p = new Parser(pattern);
  const ast = p.parseTop();
  if (p.i < pattern.length) {
    throw new Error(`Unexpected trailing char at ${p.i}: ${JSON.stringify(pattern[p.i])}`);
  }
  return ast;
}

class Parser {
  constructor(src) { this.s = src; this.i = 0; this.groupCount = 0; }
  peek() { return this.s[this.i]; }
  eof() { return this.i >= this.s.length; }
  advance() { return this.s[this.i++]; }

  parseTop() {
    const node = this.parseAlt();
    return node;
  }

  parseAlt() {
    const branches = [this.parseSeq()];
    while (!this.eof() && this.peek() === '|') {
      this.advance();
      branches.push(this.parseSeq());
    }
    if (branches.length === 1) return branches[0];
    return { type: 'alt', branches };
  }

  parseSeq() {
    const items = [];
    while (!this.eof() && this.peek() !== '|' && this.peek() !== ')') {
      const atom = this.parseAtom();
      if (!atom) break;
      // quantifier?
      const q = this.parseQuant();
      if (q) items.push({ type: 'quant', min: q.min, max: q.max, lazy: q.lazy, possessive: q.possessive, child: atom });
      else items.push(atom);
    }
    if (items.length === 0) return { type: 'empty' };
    if (items.length === 1) return items[0];
    return { type: 'seq', items };
  }

  parseQuant() {
    const c = this.peek();
    let min, max, lazy = false, possessive = false;
    if (c === '*') { min = 0; max = Infinity; this.advance(); }
    else if (c === '+') { min = 1; max = Infinity; this.advance(); }
    else if (c === '?') { min = 0; max = 1; this.advance(); }
    else if (c === '{') {
      const m = this.s.slice(this.i).match(/^\{(\d+)(,(\d*)?)?\}/);
      if (!m) return null;
      min = parseInt(m[1], 10);
      if (m[2] === undefined) { max = min; }
      else if (m[3] === '' || m[3] === undefined) { max = Infinity; }
      else { max = parseInt(m[3], 10); }
      this.i += m[0].length;
    } else {
      return null;
    }
    // lazy / possessive suffix
    if (this.peek() === '?') { lazy = true; this.advance(); }
    else if (this.peek() === '+') { possessive = true; this.advance(); }
    return { min, max, lazy, possessive };
  }

  parseAtom() {
    const c = this.peek();
    if (c === undefined) return null;
    if (c === '(') {
      this.advance();
      // group type
      let capturing = true;
      let name = null;
      let lookahead = null; // 'pos'|'neg'|null
      let lookbehind = false;
      if (this.peek() === '?') {
        this.advance();
        const n = this.peek();
        if (n === ':') { capturing = false; this.advance(); }
        else if (n === '<') {
          this.advance();
          if (this.peek() === '=' || this.peek() === '!') {
            lookbehind = true;
            lookahead = this.peek() === '=' ? 'pos' : 'neg';
            this.advance();
          } else {
            // named group
            const m = this.s.slice(this.i).match(/^([A-Za-z_]\w*)>/);
            if (!m) throw new Error('Bad named group');
            name = m[1];
            this.i += m[0].length;
            capturing = true;
          }
        } else if (n === '=') { lookahead = 'pos'; this.advance(); }
        else if (n === '!') { lookahead = 'neg'; this.advance(); }
        else {
          throw new Error(`Unsupported group modifier ?${n}`);
        }
      }
      const child = this.parseAlt();
      if (this.peek() !== ')') throw new Error('Expected )');
      this.advance();
      const groupIndex = capturing ? ++this.groupCount : null;
      if (lookahead) {
        return { type: 'look', dir: lookbehind ? 'behind' : 'ahead', sense: lookahead, child };
      }
      return { type: 'group', capturing, name, index: groupIndex, child };
    }
    if (c === '[') {
      return this.parseClass();
    }
    if (c === '^') { this.advance(); return { type: 'anchor', kind: '^' }; }
    if (c === '$') { this.advance(); return { type: 'anchor', kind: '$' }; }
    if (c === '.') { this.advance(); return { type: 'dot' }; }
    if (c === '\\') {
      this.advance();
      if (this.eof()) throw new Error('Trailing backslash');
      const e = this.advance();
      if ('dDwWsS'.includes(e)) return { type: 'escape', kind: e };
      if (e === 'b' || e === 'B') return { type: 'anchor', kind: '\\' + e };
      if (e === 'A' || e === 'Z' || e === 'z') return { type: 'anchor', kind: '\\' + e };
      if (/[1-9]/.test(e)) return { type: 'backref', index: parseInt(e, 10) };
      // generic escaped literal
      return { type: 'lit', value: e };
    }
    // plain literal (not special)
    if ('*+?{}()[]|.^$\\'.includes(c)) {
      // shouldn't happen for these
    }
    this.advance();
    return { type: 'lit', value: c };
  }

  parseClass() {
    // assumes at '['
    this.advance(); // [
    let neg = false;
    if (this.peek() === '^') { neg = true; this.advance(); }
    const ranges = [];
    let first = true;
    while (!this.eof() && this.peek() !== ']') {
      let from, to;
      if (this.peek() === '\\') {
        this.advance();
        const e = this.advance();
        if ('dDwWsS'.includes(e)) {
          ranges.push({ type: 'escape', kind: e });
          continue;
        }
        from = to = e;
      } else {
        from = this.advance();
        if (from === '-' && first) {
          // literal dash at start
          from = '-';
        }
      }
      // range?
      if (!ranges.length || ranges[ranges.length-1].type !== 'escape') {
        // check for range dash
        if (this.peek() === '-' && this.s[this.i+1] !== ']' && this.s[this.i+1] !== undefined) {
          this.advance();
          let end;
          if (this.peek() === '\\') {
            this.advance();
            end = this.advance();
          } else {
            end = this.advance();
          }
          to = end;
        }
        ranges.push({ type: 'range', from, to });
      }
      first = false;
    }
    if (this.peek() !== ']') throw new Error('Unterminated character class');
    this.advance(); // ]
    return { type: 'class', neg, ranges };
  }
}

export function groupCount(ast) {
  let n = 0;
  walk(ast, (node) => {
    if (node.type === 'group' && node.capturing) n = Math.max(n, node.index || 0);
  });
  return n;
}

export function walk(node, fn) {
  if (!node) return;
  fn(node);
  switch (node.type) {
    case 'seq': node.items.forEach(x => walk(x, fn)); break;
    case 'alt': node.branches.forEach(x => walk(x, fn)); break;
    case 'group': case 'quant': walk(node.child, fn); break;
    case 'look': walk(node.child, fn); break;
  }
}
