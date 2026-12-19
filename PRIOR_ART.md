# Prior Art and Gap Analysis: RegexLab

RegexLab sits next to established tools in this space. This page describes what common
alternatives cover and where RegexLab adds value.

## Capability comparison

| Capability | RegexLab | Typical alternative |
| --- | :---: | :---: |
| Proves ReDoS with generated inputs | Yes | Pattern heuristics only |
| NFA visualization and plain-English explanation | Yes | Rarely |
| Runs offline with zero dependencies | Yes | Online regex sites |

## The gap this project closes

Debugging regexes is hard, especially with backtracking and catastrophic backtracking risks. RegexLab visualizes matches and capture groups, explains the pattern in plain English, and proves ReDoS risk by generating worst-case inputs.

## What is intentionally out of scope

- No hosted service, user accounts, or cloud sync.
- No telemetry: all analysis runs locally on your machine.
- Input formats and languages are limited to those listed in the README.

## Status

This gap analysis is reviewed with each release. Comments and corrections are welcome in
[Discussions](https://github.com/nikhilgiri047/regexlab/discussions).
