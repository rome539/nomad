// Never strand a creature. Preserve the original choices (including the
// allWays list used by thresholds) when every exit or no exit qualifies.
// Strict capacity checks can also require an empty result. Evaluate each rule once per exit.
export function preferWays<E>(ways: E[], allowed: (way: E) => boolean, allowEmpty = false): E[] {
  let kept: E[] | undefined;
  let prefix = 0;
  for (let i = 0; i < ways.length; i++) {
    if (!allowed(ways[i])) continue;
    if (i === prefix) prefix++;
    else (kept ??= ways.slice(0, prefix)).push(ways[i]);
  }
  if (!kept && !prefix && allowEmpty && ways.length) return [];
  return kept ?? (prefix && prefix < ways.length ? ways.slice(0, prefix) : ways);
}
