# regexlab

> **Most regex tools show you matches. RegexLab shows you why.**

Offline regex workbench: live matching, capture groups, NFA automaton visualization, plain-English explanation, and a ReDoS prover. Zero dependencies. Runs entirely offline.

**Who it's for:** developers writing and debugging regexes, security teams checking for ReDoS patterns, and teams validating input sanitization regexes.

<p align="center">
  <a href="https://github.com/nikhilgiri047/regexlab/actions/workflows/ci.yml"><img src="https://github.com/nikhilgiri047/regexlab/actions/workflows/ci.yml/badge.svg" alt="CI status" /></a>
  <a href="https://github.com/nikhilgiri047/regexlab/releases"><img src="https://img.shields.io/github/v/release/nikhilgiri047/regexlab?color=7c3aed&label=release" alt="Latest release" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-22c55e.svg" alt="MIT license" /></a>
  <img src="https://img.shields.io/badge/runtime-Node.js%2018%2B-339933?logo=node.js&logoColor=white" alt="Node.js 18+" />
  <img src="https://img.shields.io/badge/dependencies-zero-0ea5e9" alt="Zero dependencies" />
</p>

<p align="center">
  <img src="docs/screenshots/overview.png" alt="RegexLab dashboard: NFA automaton, plain-English explanation, and ReDoS proof" width="100%" />
</p>

### The 5 capabilities

Test your regex and receive:

- **Live matching** — match and capture-group highlighting
- **NFA visualization** — see the automaton behind your pattern
- **Plain-English explanation** — natural language description of any regex
- **ReDoS prover** — generate worst-case inputs and measure backtracking
- **Regex budget** — track quantifiers, groups, and alternatives

### What you'll get

Run regexlab on any regex and receive:

- **Match highlighting** — visual match and capture-group highlighting
- **NFA automaton** — Thompson NFA construction and visualization
- **Plain-English explanation** — step-by-step pattern description
- **ReDoS proof** — generated worst-case inputs with backtracking count
- **Safe rewrite suggestions** — proven-safe alternatives to vulnerable patterns
- **Regex budget tracking** — quantifiers, groups, and alternatives count
- **CLI** — match, explain, redos, automaton commands
- **Light and dark themes** and strict CSP
- **Zero runtime dependencies**

## Contents

- [Why regexlab?](#why-regexlab)
- [Key features](#key-features)
- [Quick start](#quick-start)
- [Example output](#example-output)
- [The 5 capabilities](#the-5-capabilities)
- [How it works](#how-it-works)
- [API](#api)
- [Dashboard](#dashboard)
- [Limitations](#limitations)
- [Documentation](#documentation)
- [FAQ](#faq)
- [Getting help](#getting-help)
- [Contributing](#contributing)
- [License](#license)
- [Roadmap](#roadmap)

## Why regexlab?

Debugging regexes is hard, especially with backtracking and catastrophic backtracking risks. RegexLab visualizes matches and capture groups, explains the pattern in plain English, and proves ReDoS risk by generating worst-case inputs.

| | RegexLab | Typical alternative |
| --- | :---: | :---: |
| Proves ReDoS with generated inputs | Yes | Pattern heuristics only |
| NFA visualization and plain-English explanation | Yes | Rarely |
| Runs offline with zero dependencies | Yes | Online regex sites |
| Safe rewrite suggestions | Yes | Manual rework |

## Key features

- Live matching with match and capture-group highlighting
- NFA automaton visualization
- Plain-English explanation of any pattern
- Regex budget tracking: quantifiers, groups, alternatives
- ReDoS prover that generates worst-case inputs and measures backtracking
- CLI: match, explain, redos, automaton
- Local dashboard; light and dark themes, strict CSP

## Quick start

**Requirements:** Node.js 18+. Zero runtime dependencies.

1. Install globally:

   ```bash
   npm install -g regexlab
   ```

2. Test a pattern:

   ```bash
   regexlab match --pattern "^[a-zA-Z0-9]+$" --text Hello123
   ```

3. Explain a pattern:

   ```bash
   regexlab explain "(a+)+$"
   ```

4. Check for ReDoS:

   ```bash
   regexlab redos "(a|aa)+$"
   ```

5. Start the dashboard:

   ```bash
   regexlab serve --port 8080
   ```

   A local dashboard opens on port 8080 with matching, NFA visualization, and ReDoS proof.

## Example output

```
$ regexlab redos "(a|aa)+$"

Pattern: (a|aa)+$
Worst-case input: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaa!"
Backtracking steps: 2^24 (16,777,216)
Time: 4.2s
Risk: CRITICAL

Safe rewrite suggestion:
  ^a+$ (equivalent, no backtracking)
  Backtracking steps: 0
  Risk: SAFE
```

## The 5 capabilities

**Live matching** — match and capture-group highlighting. See exactly which parts of your text match and how groups capture.

**NFA visualization** — see the automaton behind your pattern. Thompson NFA construction and simulation.

**Plain-English explanation** — step-by-step pattern description. Understand what your regex does without reading the syntax.

**ReDoS prover** — generate worst-case inputs and measure backtracking. Prove catastrophic backtracking risk with actual inputs.

**Safe rewrite suggestions** — proven-safe alternatives to vulnerable patterns. Get a safe equivalent regex.

## How it works

The analysis is deterministic and explainable. Core building blocks:

- Thompson NFA construction and simulation
- Backtracking complexity analysis for ReDoS
- Automaton visualization
- Safe rewrite generation

Every result is computed locally. No cloud calls, no telemetry, no hidden heuristics.

## API

```js
import { match, explain, redos, automaton } from 'regexlab';

const result = match('^[a-zA-Z0-9]+$', 'Hello123');
console.log(result.matches, result.groups);

const explanation = explain('(a+)+$');
console.log(explanation.steps, explanation.summary);

const proof = redos('(a|aa)+$');
console.log(proof.risk, proof.input, proof.backtracking);

const nfa = automaton('(a+)+$');
console.log(nfa.states, nfa.transitions);
```

Advanced helpers are available on the same instance: `getBudget, getGroups, getBacktrackingCount, getSafeRewrite`.

## Dashboard

The local dashboard (`ui/dashboard.html`) shows matching, NFA visualization, and ReDoS proof. It supports light and dark themes. It runs fully offline: no CDNs, no network calls.

## Limitations

- Input must be a valid regular expression.
- ReDoS proof uses generated worst-case inputs; real-world attack vectors may differ.
- NFA visualization works for standard regex features; some advanced features are not supported.
- The dashboard shows sample data; load your own pattern to see real results.

## Documentation

- [`docs/`](docs/) — architecture, API, and benchmarks (BENCHMARKS.md, DESIGN.md)
- [PRIOR_ART.md](PRIOR_ART.md) — prior art and where this project adds value
- [SECURITY.md](SECURITY.md) — how to report a vulnerability
- [CONTRIBUTING.md](CONTRIBUTING.md) — development setup and pull request rules
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) — community standards

## FAQ

**Does it run in a browser?** The dashboard is plain HTML/CSS/JS and works offline. The regexlab engine runs on Node.js.

**Can I use it in CI?** Yes. Call the API functions in a Node script and fail the build on ReDoS risk.

**Does it send data anywhere?** No. All computation runs on your machine.

**Why not just use regex101?** regex101 explains matches. RegexLab proves ReDoS risk and suggests safe rewrites.

## Getting help

- Open an [issue](https://github.com/nikhilgiri047/regexlab/issues) for bugs or feature requests.
- Start a [discussion](https://github.com/nikhilgiri047/regexlab/discussions) for questions.
- See [SECURITY.md](SECURITY.md) to report a vulnerability privately.

## Contributing

Issues and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first, run the test suite, and keep changes focused.

```bash
npm install
npm test
```

## License

MIT &copy; [nikhilgiri047](https://github.com/nikhilgiri047/regexlab). See [LICENSE](LICENSE). This project is free to use, modify, and distribute.

## Roadmap

- [ ] GitHub Action for CI ReDoS checking
- [ ] VS Code extension with inline regex explanation
- [ ] More regex flavors (PCRE, Python, Java)
- [ ] More safe rewrite patterns

## Star this repo

If regexlab helps you debug and secure your regexes, please star the repo. It helps others discover the project.

## Star history

<p align="center">
  <a href="https://star-history.com/#nikhilgiri047/regexlab&Date"><img src="https://api.star-history.com/svg?repos=nikhilgiri047/regexlab&type=Date" alt="Star history chart" width="600" /></a>
</p>
