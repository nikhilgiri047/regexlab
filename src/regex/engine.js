// src/regex/engine.js
export function tryCompile(pattern, flags = '') {
  try {
    // ensure global flag for matchAll when needed handled by caller
    return { re: new RegExp(pattern, flags), error: null };
  } catch (e) {
    return { re: null, error: e.message };
  }
}

export function findAll(pattern, flags, text) {
  const f = flags.includes('g') ? flags : flags + 'g';
  let re;
  try { re = new RegExp(pattern, f); } catch (e) { return { error: e.message, matches: [] }; }
  const matches = [];
  let m;
  // reset lastIndex
  re.lastIndex = 0;
  let guard = 0;
  while ((m = re.exec(text)) !== null) {
    matches.push({
      index: m.index,
      length: m[0].length,
      value: m[0],
      groups: m.slice(1),
      named: m.groups || null,
      input: text,
    });
    if (m[0].length === 0) {
      re.lastIndex++;
      if (re.lastIndex > text.length) break;
    }
    guard++;
    if (guard > 100000) break;
  }
  return { error: null, matches };
}

export function testMatch(pattern, flags, text) {
  let re;
  try { re = new RegExp(pattern, flags); } catch (e) { return { error: e.message, matched: false }; }
  return { error: null, matched: re.test(text) };
}

export function highlightHtml(pattern, flags, text) {
  // returns array of {start,end} ranges for matches
  const r = findAll(pattern, flags, text);
  if (r.error) return r;
  return { error: null, ranges: r.matches.map(m => ({ start: m.index, end: m.index + m.length, value: m.value })) };
}
