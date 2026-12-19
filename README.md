<div align="center">
  <img src="docs/banner.svg" alt="RegexLab banner" width="100%" />
</div>

<p align="center">
  <a href="https://github.com/nikhilgiri047/regexlab/actions/workflows/ci.yml"><img src="https://github.com/nikhilgiri047/regexlab/actions/workflows/ci.yml/badge.svg" alt="CI status" /></a>
  <a href="https://github.com/nikhilgiri047/regexlab/releases"><img src="https://img.shields.io/github/v/release/nikhilgiri047/regexlab?color=7c3aed&label=release" alt="Latest release" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-22c55e.svg" alt="MIT license" /></a>
  <img src="https://img.shields.io/badge/runtime-Node.js%2018%2B-339933?logo=node.js&logoColor=white" alt="Node.js 18+" />
  <a href="https://github.com/nikhilgiri047/regexlab/stargazers"><img src="https://img.shields.io/github/stars/nikhilgiri047/regexlab?style=social" alt="GitHub stars" /></a>
</p>

<h3 align="center">Test, explain, and prove your regular expressions — including ReDoS attacks.</h3>

<p align="center">Offline regex workbench: live matching, capture groups, NFA automaton visualization, plain-English explanation, and a ReDoS prover.</p>

<p align="center">
  <a href="#quick-start"><strong>Quick start</strong></a> &middot;
  <a href="#key-features"><strong>Features</strong></a> &middot;
  <a href="#how-it-works"><strong>How it works</strong></a> &middot;
  <a href="https://github.com/nikhilgiri047/regexlab/discussions"><strong>Discussions</strong></a>
</p>

<p align="center">
  <img src="docs/screenshots/overview.png" alt="RegexLab dashboard" width="100%" />
</p>

## Why RegexLab?

Debugging regexes is hard, especially with backtracking and catastrophic backtracking risks. RegexLab visualizes matches and capture groups, explains the pattern in plain English, and proves ReDoS risk by generating worst-case inputs.

| | RegexLab | Typical alternative |
| --- | :---: | :---: |
| Proves ReDoS with generated inputs | Yes | Pattern heuristics only |
| NFA visualization and plain-English explanation | Yes | Rarely |
| Runs offline with zero dependencies | Yes | Online regex sites |

## Who it's for

- Developers writing and debugging regexes
- Security teams checking for ReDoS patterns
- Teams validating input sanitization regexes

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

```bash
npm install -g regexlab
regexlab match --pattern "^[a-zA-Z0-9]+$" --text Hello123
regexlab serve --port 8080
```

Match result with groups and budget compliance, then a local dashboard.

## Usage

```bash
regexlab explain "(a+)+$"
regexlab redos "(a|aa)+$"
```

## How it works

The analysis is deterministic and explainable. Core building blocks:

- Thompson NFA construction and simulation
- Backtracking complexity analysis for ReDoS
- Automaton visualization

Every result is computed locally. No cloud calls, no telemetry, no hidden heuristics.

## Documentation

- [`docs/`](docs/) — architecture, API, and benchmarks (BENCHMARKS.md, DESIGN.md)
- [PRIOR_ART.md](PRIOR_ART.md) — prior art and where this project adds value
- [SECURITY.md](SECURITY.md) — how to report a vulnerability
- [CONTRIBUTING.md](CONTRIBUTING.md) — development setup and pull request rules
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) — community standards

## Contributing

Issues and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first, run the test suite, and keep changes focused.

## License

MIT &copy; [nikhilgiri047](https://github.com/nikhilgiri047/regexlab). See [LICENSE](LICENSE).
