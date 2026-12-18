# RegexLab

**An offline regular-expression workbench.** Test patterns against text with live highlighting and capture groups, visualize the NFA (Thompson construction), get a plain-English explanation, and — the part other tools skip — prove whether a pattern can be driven into catastrophic backtracking (ReDoS) by generating a worst-case input, counting the blow-up, and verifying a safe rewrite side by side.

One Node process, one static page, zero network. No cloud, no CDN, no API keys.

![RegexLab ReDoS proof](docs/screenshots/overview.png)

![tests](https://img.shields.io/badge/tests-19%20passing-brightgreen)
![runtime deps](https://img.shields.io/badge/runtime%20deps-0-blue)
![network](https://img.shields.io/badge/network-offline-lightgrey)
![license](https://img.shields.io/badge/license-MIT-green)

## Why

regex101 and friends are excellent at *matching*. They are not good at answering the question that actually ships bugs: **"will this pattern hang on untrusted input?"**

redos-detector and redoctor score the risk statically but do not show the blow-up. ReDoSaur shows the blow-up but is a single-purpose demo. RegexLab puts matching, explanation, automaton visualization, and a ReDoS prover in one offline tool, and the prover does not just report — it generates the attack string, measures real elapsed time across increasing lengths, and re-runs a suggested safe rewrite to *prove* the fix removes the blow-up.

## What the state of the art does and why we differ

- **regex101 / RegExr** (browser): best-in-class matching, groups, explanation, debugger (Pro). No ReDoS analysis, no automaton view, network-dependent, freemium.
- **rgx** (Rust, terminal): step-through debugger, ReDoS via rxray, 3 engines. Terminal-only, optional ReDoS build, no safe-rewrite proof.
- **redos-detector** (Node/browser): path-enumeration score plus score=1 "safe". No visualization, no rewrite suggestion, no empirical proof.
- **redoctor** (Python): hybrid static + fuzzing, attack strings, complexity class. CLI/library only, no UI, no automaton view.
- **ReDoSaur** (browser): real backtracking step counter, attack string, safe rewrite with side-by-side. Single purpose, no matching/explanation.

RegexLab's novelty: **a single offline tool combining (1) a live matching debugger with group capture, (2) a Thompson NFA visualizer, (3) a plain-English explainer, and (4) a ReDoS prover that generates the worst-case input, measures real elapsed time, and verifies a suggested safe rewrite side by side** — with zero network and zero dependencies.

Scoped honestly: the prover uses the host engine (JavaScript `RegExp`) for timing, so complexity classes are empirical for that engine; the static analyzer is heuristic (nested quantifiers with overlapping character sets, overlapping alternation, broad unbounded classes).

## Quickstart

```bash
cd regexlab
npm test          # 19 tests, node --test
npm run lint      # syntax check on src
npm start         # serves http://127.0.0.1:8080
```

Open `http://127.0.0.1:8080`. Type a pattern in the top bar; the Match, Automaton, ReDoS, Explain, and Tests tabs update live.

### CLI

```bash
node src/cli.js serve [--port 8080] [--host 127.0.0.1]
node src/cli.js match --pattern 'a+' --text 'aaab'
node src/cli.js explain '\d+'
node src/cli.js redos '(a+)+'
node src/cli.js automaton 'a(b|c)+'
```

## Docker

```bash
docker compose up --build
```

## API

All endpoints under `/api`. POST bodies are JSON.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | liveness |
| POST | `/api/parse` | `{pattern}` → `{ok, groupCount}` or `{ok:false,error}` |
| POST | `/api/compile` | `{pattern,flags}` → `{ok,error}` |
| POST | `/api/match` | `{pattern,flags,text}` → `{matches:[{index,length,value,groups,named}]}` |
| POST | `/api/explain` | `{pattern}` → `{text}` |
| POST | `/api/automaton` | `{pattern}` → `{states,transitions,start,accept,error}` |
| POST | `/api/redos` | `{pattern}` → `{risk,complexity,findings,attack,suggestion}` |
| POST | `/api/prove` | `{pattern,suggestion}` → `{results,suggestionResults,attack}` |

## Testing

```bash
npm test   # 19 tests
npm run lint
```

## License

MIT — see [LICENSE](LICENSE).
