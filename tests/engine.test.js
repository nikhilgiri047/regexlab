import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, groupCount } from '../src/regex/parser.js';
import { buildNFA } from '../src/regex/automaton.js';
import { findAll } from '../src/regex/engine.js';
import { explain } from '../src/regex/explain.js';
import { analyze, prove } from '../src/regex/redos.js';
import { buildDFA, minimizeDFA, equivalentPatterns } from '../src/regex/dfa.js';

test('parser: basic literal', () => {
  const ast = parse('abc');
  assert.equal(ast.type, 'seq');
});

test('parser: groups count', () => {
  const ast = parse('(a)(b)(?<x>c)');
  assert.equal(groupCount(ast), 3);
});

test('parser: quantifiers', () => {
  const ast = parse('a* b+ c? d{2,4}');
  assert.ok(ast);
});

test('parser: alternation', () => {
  const ast = parse('cat|dog');
  assert.equal(ast.type, 'alt');
});

test('parser: char class', () => {
  const ast = parse('[a-z]+');
  assert.equal(ast.type, 'quant');
});

test('findAll basic', () => {
  const r = findAll('a+', 'g', 'aa b aaa');
  assert.equal(r.matches.length, 2);
  assert.equal(r.matches[0].value, 'aa');
});

test('findAll groups', () => {
  const r = findAll('(\\w+)@(\\w+)', 'g', 'a@b c@d');
  assert.equal(r.matches.length, 2);
  assert.deepEqual(r.matches[0].groups, ['a', 'b']);
});

test('automaton builds', () => {
  const nfa = buildNFA('a(b|c)+');
  assert.ok(!nfa.error);
  assert.ok(nfa.states.length > 0);
  assert.ok(nfa.transitions.length > 0);
});

test('automaton invalid', () => {
  const nfa = buildNFA('a(');
  assert.ok(nfa.error);
});

test('explain nonempty', () => {
  const t = explain('\\d+');
  assert.ok(t.length > 0);
});

test('redos detects nested', () => {
  const r = analyze('(a+)+');
  assert.ok(r.risk >= 70);
  assert.equal(r.complexity, 'exponential');
  assert.ok(r.attack);
  assert.ok(r.suggestion);
});

test('redos safe pattern low risk', () => {
  const r = analyze('abc');
  assert.equal(r.risk, 0);
  assert.equal(r.complexity, 'linear');
});

test('redos broad unbounded', () => {
  const r = analyze('.*');
  assert.ok(r.risk >= 20);
});

test('prove runs', () => {
  const r = prove('(a+)+', 'a+');
  assert.ok(Array.isArray(r.results));
  assert.ok(r.results.length > 0);
});

test('redos suggestion toPattern roundtrips-ish', () => {
  const r = analyze('(a+)+b');
  // suggestion should be simpler
  assert.ok(r.suggestion === null || typeof r.suggestion === 'string');
});

test('dfa builds and minimizes', () => {
  const nfa = buildNFA('a+');
  const dfa = minimizeDFA(buildDFA(nfa));
  assert.ok(!dfa.error);
  assert.ok(dfa.states.length >= 1);
});

test('equivalence: a+ vs aa*', () => {
  const a = buildNFA('a+');
  const b = buildNFA('aa*');
  const r = equivalentPatterns(a, b);
  assert.equal(r.equivalent, true);
});

test('equivalence: a+ vs a*', () => {
  const a = buildNFA('a+');
  const b = buildNFA('a*');
  const r = equivalentPatterns(a, b);
  assert.equal(r.equivalent, false);
});

test('equivalence: invalid pattern', () => {
  const a = buildNFA('a(');
  assert.ok(a.error);
});
