#!/usr/bin/env node
// src/cli.js
import { start } from './server.js';
import { findAll, tryCompile } from './regex/engine.js';
import { explain } from './regex/explain.js';
import { analyze } from './regex/redos.js';
import { buildNFA } from './regex/automaton.js';

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) { args[key] = next; i++; }
      else { args[key] = true; }
    } else {
      args._.push(a);
    }
  }
  return args;
}

const args = parseArgs(process.argv.slice(2));
const cmd = args._[0];

if (cmd === 'serve') {
  const port = parseInt(args.port || '8080', 10);
  const host = args.host || '127.0.0.1';
  start(port, host);
} else if (cmd === 'match') {
  const pattern = args.pattern || args._[1];
  const text = args.text || args._[2] || '';
  const flags = args.flags || '';
  const r = findAll(pattern, flags, text);
  console.log(JSON.stringify(r, null, 2));
} else if (cmd === 'explain') {
  console.log(explain(args._[1] || args.pattern));
} else if (cmd === 'redos') {
  console.log(JSON.stringify(analyze(args._[1] || args.pattern), null, 2));
} else if (cmd === 'automaton') {
  const nfa = buildNFA(args._[1] || args.pattern);
  console.log(JSON.stringify({ states: nfa.states.length, transitions: nfa.transitions.length, error: nfa.error }, null, 2));
} else {
  console.log('RegexLab CLI');
  console.log('Usage:');
  console.log('  regexlab serve [--port 8080] [--host 127.0.0.1]');
  console.log('  regexlab match --pattern <p> --text <t> [--flags <f>]');
  console.log('  regexlab explain <pattern>');
  console.log('  regexlab redos <pattern>');
  console.log('  regexlab automaton <pattern>');
}
