'use strict';

function regexComplexity(pattern) {
  let complexity = 0;
  const nested = (pattern.match(/\([^)]*\([^)]*\)/g) || []).length;
  const quantifiers = (pattern.match(/[+*?]\{?\d*/g) || []).length;
  const alternations = (pattern.match(/\|/g) || []).length;
  const charClasses = (pattern.match(/\[[^\]]*\]/g) || []).length;
  const backreferences = (pattern.match(/\\[1-9]/g) || []).length;
  complexity = nested * 5 + quantifiers * 2 + alternations * 3 + charClasses + backreferences * 4;
  return { complexity, rating: complexity < 10 ? 'simple' : complexity < 30 ? 'moderate' : complexity < 60 ? 'complex' : 'very-complex', nested, quantifiers, alternations, charClasses, backreferences };
}

function redosDetection(pattern) {
  const risks = [];
  // Nested quantifiers
  if (/\([^)]*[+*][^)]*\)[+*]/.test(pattern)) risks.push({ type: 'NESTED_QUANTIFIER', severity: 'critical', message: 'Nested quantifiers can cause catastrophic backtracking' });
  // Overlapping alternations
  if (/\([^)]*\|[^)]*\)/.test(pattern) && /[+*]/.test(pattern)) risks.push({ type: 'OVERLAPPING_ALTERNATION', severity: 'high', message: 'Alternation with quantifier may cause backtracking' });
  // Greedy quantifier on large input
  if (/\.\*/.test(pattern)) risks.push({ type: 'GREEDY_WILDCARD', severity: 'medium', message: 'Greedy .* can cause performance issues on large inputs' });
  // Backtracking potential
  const backtrackScore = (pattern.match(/[+*]/g) || []).length * (pattern.match(/\(/g) || []).length;
  if (backtrackScore > 10) risks.push({ type: 'HIGH_BACKTRACK', severity: 'high', message: `Backtracking score ${backtrackScore} exceeds threshold` });
  return { risks, isSafe: risks.filter(r => r.severity === 'critical').length === 0, backtrackScore };
}

function regexOptimization(pattern) {
  const suggestions = [];
  if (/\.\*/.test(pattern)) suggestions.push('Replace .* with more specific character class');
  if (pattern.includes('\\d') && pattern.includes('[0-9]')) suggestions.push('Use either \\d or [0-9], not both');
  if (/\(\?:/.test(pattern)) suggestions.push('Non-capturing groups are good for performance');
  if (pattern.length > 100) suggestions.push('Consider breaking into multiple smaller patterns');
  if (!pattern.includes('^') && !pattern.includes('$')) suggestions.push('Add anchors (^/$) if matching full strings');
  return { suggestions, count: suggestions.length };
}

function regexTestCoverage(pattern, testStrings) {
  const regex = new RegExp(pattern);
  const results = testStrings.map(s => ({ input: s, matches: regex.test(s), match: s.match(regex) }));
  const matchCount = results.filter(r => r.matches).length;
  return { results, matchCount, total: testStrings.length, coverage: testStrings.length > 0 ? Math.round((matchCount / testStrings.length) * 100) : 0 };
}

export { regexComplexity, redosDetection, regexOptimization, regexTestCoverage };