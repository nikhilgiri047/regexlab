// src/server.js
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildNFA } from './regex/automaton.js';
import { buildDFA, minimizeDFA, equivalentPatterns } from './regex/dfa.js';
import { findAll, tryCompile } from './regex/engine.js';
import { explain } from './regex/explain.js';
import { analyze, prove } from './regex/redos.js';
import { parse, groupCount } from './regex/parser.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STATIC = path.resolve(__dirname, '..', 'static');
const PORT_DEFAULT = 8080;

function send(res, status, body, type = 'application/json') {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', c => { data += c; if (data.length > 2_000_000) reject(new Error('too large')); });
    req.on('end', () => { try { resolve(data ? JSON.parse(data) : {}); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
}

function serveStatic(req, res) {
  let url = req.url.split('?')[0];
  if (url === '/') url = '/index.html';
  const filePath = path.join(STATIC, url);
  if (!filePath.startsWith(STATIC)) { send(res, 403, 'forbidden', 'text/plain'); return; }
  fs.readFile(filePath, (err, buf) => {
    if (err) { send(res, 404, 'not found', 'text/plain'); return; }
    const ext = path.extname(filePath).toLowerCase();
    const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
    res.writeHead(200, { 'Content-Type': types[ext] || 'application/octet-stream' });
    res.end(buf);
  });
}

export function createServer() {
  return http.createServer(async (req, res) => {
    const url = req.url.split('?')[0];
    try {
      if (url === '/favicon.ico') { res.writeHead(204); res.end(); return; }
      if (url === '/api/health' && req.method === 'GET') {
        return send(res, 200, { status: 'ok', version: '1.0.0' });
      }
      if (url === '/api/parse' && req.method === 'POST') {
        const b = await readBody(req);
        try {
          const ast = parse(b.pattern || '');
          return send(res, 200, { ok: true, groupCount: groupCount(ast) });
        } catch (e) {
          return send(res, 200, { ok: false, error: e.message });
        }
      }
      if (url === '/api/match' && req.method === 'POST') {
        const b = await readBody(req);
        const r = findAll(b.pattern || '', b.flags || '', b.text || '');
        return send(res, 200, r);
      }
      if (url === '/api/compile' && req.method === 'POST') {
        const b = await readBody(req);
        const r = tryCompile(b.pattern || '', b.flags || '');
        return send(res, 200, { ok: !!r.re, error: r.error });
      }
      if (url === '/api/explain' && req.method === 'POST') {
        const b = await readBody(req);
        return send(res, 200, { text: explain(b.pattern || '') });
      }
      if (url === '/api/automaton' && req.method === 'POST') {
        const b = await readBody(req);
        return send(res, 200, buildNFA(b.pattern || ''));
      }
      if (url === '/api/dfa' && req.method === 'POST') {
        const b = await readBody(req);
        const nfa = buildNFA(b.pattern || '');
        if (nfa.error) return send(res, 200, { error: nfa.error });
        const dfa = minimizeDFA(buildDFA(nfa));
        return send(res, 200, { alphabet: dfa.alphabet, states: dfa.states.length, accept: dfa.accept, transitions: dfa.transitions, start: dfa.start, minimized: true });
      }
      if (url === '/api/equivalent' && req.method === 'POST') {
        const b = await readBody(req);
        const nfaA = buildNFA(b.patternA || '');
        const nfaB = buildNFA(b.patternB || '');
        if (nfaA.error) return send(res, 200, { error: 'A: ' + nfaA.error });
        if (nfaB.error) return send(res, 200, { error: 'B: ' + nfaB.error });
        return send(res, 200, equivalentPatterns(nfaA, nfaB));
      }
      if (url === '/api/redos' && req.method === 'POST') {
        const b = await readBody(req);
        return send(res, 200, analyze(b.pattern || '', b.mode || 'js'));
      }
      if (url === '/api/prove' && req.method === 'POST') {
        const b = await readBody(req);
        return send(res, 200, prove(b.pattern || '', b.suggestion || null, b.mode || 'js'));
      }
      // static
      return serveStatic(req, res);
    } catch (e) {
      return send(res, 500, { error: e.message });
    }
  });
}

export function start(port = PORT_DEFAULT, host = '127.0.0.1') {
  const server = createServer();
  server.listen(port, host, () => {
    console.log(`RegexLab listening on http://${host}:${port}`);
  });
  return server;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = parseInt(process.env.PORT || '', 10) || PORT_DEFAULT;
  start(port);
}
