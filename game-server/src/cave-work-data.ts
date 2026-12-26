import type { Blocked } from "./cave-shift";

interface Silk { a: string; b: string; tended: number }
// A crawl dug round a fall or a slab (2026-12-02) carries the blockage it belongs to
// ("fall" or "slab") and the doorway's own direction back from b, read from the
// doorway record; it lives while the way is blocked and goes when it opens.
export interface Crawl { a: string; b: string; dir: string; tended: number; back?: string; blocks?: Blocked["kind"] }
export interface Work { silk: Silk[]; crawls: Crawl[] }

function validWay(x: Silk): boolean {
  return !!x && typeof x.a === "string" && !!x.a && typeof x.b === "string" && !!x.b && Number.isFinite(x.tended);
}

// Never replace unreadable saved work with an empty floor. Callers distinguish
// an absent event (no work yet) from a present record that failed validation.
export function parseCaveWork(data: string): Work | null {
  let w: Work;
  try { w = JSON.parse(data); } catch { return null; }
  if (!Array.isArray(w?.silk) || !Array.isArray(w.crawls)) return null;
  for (const s of w.silk) if (!validWay(s)) return null;
  for (const c of w.crawls) {
    if (!validWay(c) || typeof c.dir !== "string" || !c.dir) return null;
    if (c.back !== undefined && (typeof c.back !== "string" || !c.back)) return null;
    if (c.blocks !== undefined && c.blocks !== "fall" && c.blocks !== "slab") return null;
  }
  return w;
}
