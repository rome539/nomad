// What a slow frame was doing, for the SLOWCMD line, and nothing more.
//
// The label comes ONLY from a closed list: a frame type the server already
// accepts, or a verb the parser already resolved through its own table. Typed
// words, names, keys, rows and targets never reach it, so the log can say
// "action=cmd:attack" without ever carrying what anyone wrote.

import { VERB_ALIASES, type Verb } from "./parser";

const FRAMES = new Set(["tell-key", "sealed-tell", "bench", "trade", "forge", "bounty", "swap", "inspect", "journal", "arena"]);
const VERBS = new Set<string>(Object.values(VERB_ALIASES));
for (const v of ["say", "go", "equip", "remove"]) VERBS.add(v);

export type Phase = "hydrate" | "handle" | "save" | "alarm";

export interface SlowFrame {
  action: string;
  marks: Partial<Record<Phase, number>>;
}

export function begin(): SlowFrame {
  return { action: "none", marks: {} };
}

// Each setter shrugs at a missing record: a zone built for a test, not by the
// queue, still answers its frames.

/** A frame type the server routes by itself (bench, trade, …), else "other". */
export function frame(f: SlowFrame | undefined, type: unknown): void {
  if (!f) return;
  f.action = typeof type === "string" && FRAMES.has(type) ? type : "other";
}

/** A typed line once the parser has named its verb; unknown verbs say "other". */
export function verb(f: SlowFrame | undefined, v: Verb | string | undefined): void {
  if (!f) return;
  f.action = typeof v === "string" && VERBS.has(v) ? "cmd:" + v : "cmd:other";
}

/** A typed line answered before the verb table: an alias, the gatehouse, a miss. */
export function route(f: SlowFrame | undefined, name: "alias" | "gatehouse" | "miss" | "away"): void {
  if (!f) return;
  f.action = "cmd:" + name;
}

export function mark(f: SlowFrame | undefined, phase: Phase, ms: number): void {
  if (!f) return;
  f.marks[phase] = (f.marks[phase] ?? 0) + ms;
}

/** "SLOWCMD action=cmd:attack wait=12ms work=1840ms hydrate=0 handle=1790 save=48 alarm=2" */
export function line(f: SlowFrame, wait: number, work: number): string {
  let s = "SLOWCMD action=" + f.action + " wait=" + wait + "ms work=" + work + "ms";
  for (const p of ["hydrate", "handle", "save", "alarm"] as Phase[]) {
    if (f.marks[p] !== undefined) s += " " + p + "=" + f.marks[p];
  }
  return s;
}
