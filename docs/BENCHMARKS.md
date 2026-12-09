# Benchmarks — RegexLab

Machine: Windows 11, Node v22.23.2, single core, no Docker.

## ReDoS analyser (`analyze`)

| pattern | risk | complexity | time (ms) |
| --- | --- | --- | --- |
| `(a+)+` | 90 | exponential | 0.722 |
| `(a\|a)+` | 80 | polynomial | 0.062 (after fix) |
| `a+b` | 0 | linear | 0.049 |
| `.*` | 40 | polynomial | 0.020 |
| `(\w+)+$` | 90 | exponential | 0.191 |

## NFA builder (`buildNFA`)

| pattern | states | transitions | time (ms) |
| --- | --- | --- | --- |
| `a(b\|c)+` | 10 | 11 | 0.488 |
| `(a+)+` | 6 | 7 | 0.051 |
| `[a-z]+(foo\|bar)*` | 20 | 23 | 0.194 |

## Empirical proof

`prove('(a+)+', 'a+')` runs 30 samples. On the test machine the original pattern
reaches the 2000 ms budget within the first few lengths while the suggested
rewrite `a+` stays under 1 ms per sample.

## Tests

`npm test` — 15 tests, ~0.1 s.
`npm run lint` — node --check on all src files.
