# RegexLab

Offline regex laboratory. Built for developers who need to test, debug, and visualize regular expressions — with match highlighting, budget tracking, and explainable results.

![tests](https://img.shields.io/badge-tests-?%20passing-brightgreen)
![runtime deps](https://img.shields.io/badge/runtime%20deps-0-blue)
![network](https://img.shields.io/badge/network-offline-lightgrey)
![license](https://img.shields.io/badge/license-MIT-green)

RegexLab. Test, debug, and visualize regular expressions with match highlighting, budget tracking, and explainable results.

## Quickstart

```bash
npm install
npm start
# or: node src/cli.js match "^[a-zA-Z0-9]+$" "Hello123"
```

Expected: a result showing matches, groups, and budget compliance.

## Why it exists

Debugging regexes is hard — especially with backtracking and catastrophic backtracking risks. RegexLab visualizes what matches, highlights capture groups, and tracks your regex budget so you can see complexity before it becomes an exploit.

## Who it's for

- Developers writing and debugging regexes
- Security teams checking for ReDoS patterns
- Teams validating input sanitization regexes
- Anyone who needs offline regex testing without curl or online tools

## Key features

- Paste a regex and test string
- Highlight matches and capture groups
- Track regex budget (quantifiers, groups, alternatives)
- Detect potential catastrophic backtracking
- Export results as JSON
- Light and dark themes, strict CSP, no CDNs

## Badges

![tests](https://img.shields.io/badge-tests-?%20passing-brightgreen)
![runtime deps](https://img.shields.io/badge/runtime%20deps-0-blue)
![network](https://img.shields.io/badge/network-offline-lightgrey)
![license](https://img.shields.io/badge/license-MIT-green)

## Documentation

- `docs/` — regex syntax guide, budget method, backtracking detection

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Security

See [SECURITY.md](SECURITY.md).


## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=nikhilgiri047/regexlab&type=Date)](https://star-history.com/#nikhilgiri047/regexlab&Date)

## License

MIT