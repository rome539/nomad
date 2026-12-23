// D1's raw() for the tests' stand-in databases: the same rows all() gives, as
// plain arrays in the order the SELECT names its columns (an alias by its alias).
export function rawRows(query, rows) {
  const body = query.replace(/^\s*SELECT\s+/i, '');
  const cols = [];
  let depth = 0, from = 0;
  for (let i = 0; i < body.length; i++) {
    if (body[i] === '(') depth++;
    else if (body[i] === ')') depth--;
    else if (!depth && body[i] === ',') { cols.push(body.slice(from, i)); from = i + 1; }
    else if (!depth && /^\sFROM\s/i.test(body.slice(i, i + 6))) { cols.push(body.slice(from, i)); break; }
  }
  const names = cols.map((c) => c.trim().replace(/^[\s\S]*\sAS\s+/i, ''));
  return rows.map((r) => names.map((c) => r[c] ?? null));
}
