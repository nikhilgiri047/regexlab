# Design — RegexLab

## Research (prior art)

- regex101 documentation, debugger: https://docs.regex101.com/application/regex101-pro/regex-debugger
- rgx (terminal regex debugger, ReDoS via rxray): https://github.com/brevity1swos/rgx
- redos-detector (path enumeration score): https://github.com/tjenkinson/redos-detector
- redoctor (hybrid static + fuzzing, attack strings): https://github.com/GetPageSpeed/redoctor
- ReDoSaur (real backtracking counter + safe rewrite proof): https://github.com/ctkrug/redosaur
- php-regex (NFA/DFA logic solver, ReDoS proof): https://github.com/php-regex/php-regex
- Thompson construction: https://en.wikipedia.org/wiki/Thompson%27s_construction

## Architecture

- `src/regex/parser.js` — recursive-descent parser producing AST for a practical subset.
- `src/regex/automaton.js` — Thompson's construction: AST -> NFA (states + epsilon transitions) for visualisation.
- `src/regex/engine.js` — matching via native `RegExp` (accuracy over reimplementation).
- `src/regex/explain.js` — AST -> plain-English.
- `src/regex/redos.js` — static risk analysis + attack-string generation + empirical proof.
- `src/server.js` — node:http API + static.
- `src/cli.js` — CLI.

## World-first capability

**Offline regex workbench combining live matching, NFA visualisation, plain-English
explanation, and a ReDoS prover that generates a worst-case input, measures real
elapsed time across increasing lengths, and verifies a suggested safe rewrite side
by side** — zero network, zero dependencies. Comparable tools cover at most two of
these (ReDoSaur covers prover only; regex101 covers matching/explanation only).

## ReDoS analysis

Static heuristics:
- nested quantifier whose child contains a quantifier with overlapping character sets -> exponential.
- alternation with overlapping branches inside a quantifier -> polynomial/exponential.
- unbounded quantifier over a broad class (`.`, `\D`, `\W`, `\S`, negated class, large range) -> polynomial.

Attack string: repeated character (chosen from a literal in the pattern, default `a`)
followed by a non-matching tail (`!`). Empirical proof times `RegExp.test` on
inputs of length 1..N and records ms; a suggested rewrite (nested quantifier
flattening) is timed the same way for side-by-side comparison.

## Limitations

- Complexity classes are empirical for the JavaScript engine; other engines may differ.
- The static analyser is heuristic and may miss exotic patterns (backreferences,
  lookaround-heavy) or over-report.
- Automaton view is NFA only (no DFA minimisation).
- ReDoS proof uses a generic attack string; patterns needing a specific alphabet
  may not trigger worst case in the proof.
