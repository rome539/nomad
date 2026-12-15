// ONE PIECE, ONE STAMP (B26). A floor keeps what a piece of gear carried when it
// landed (its wear, engraving, roll, a heart's cut-hour) under "itemId@roomId",
// which holds ONE copy. A second short sword dropped beside the first used to
// overwrite it: both came back up at the second's wear, and the first's
// engraving or roll was gone. The keyed maps still hold the TOP copy, so every
// reader of a floor piece is unchanged; the copies under it wait here in
// z.groundStack and come up in turn as the ones above are taken.
import type { ZoneDO } from "./zone";

export type Stamp = { c?: number; l?: string; r?: string; h?: number };

const keyOf = (itemId: string, roomId: string): string => `${itemId}@${roomId}`;

function top(z: ZoneDO, k: string): Stamp | null {
  const s: Stamp = {};
  const c = z.groundCond.get(k), l = z.groundLore.get(k), r = z.groundRolled.get(k), h = z.groundHeart.get(k);
  if (c !== undefined) s.c = c;
  if (l !== undefined) s.l = l;
  if (r !== undefined) s.r = r;
  if (h !== undefined) s.h = h;
  return Object.keys(s).length ? s : null;
}

function setTop(z: ZoneDO, k: string, s: Stamp): void {
  if (s.c !== undefined) z.groundCond.set(k, s.c); else z.groundCond.delete(k);
  if (s.l !== undefined) z.groundLore.set(k, s.l); else z.groundLore.delete(k);
  if (s.r) z.groundRolled.set(k, s.r); else z.groundRolled.delete(k);
  if (s.h !== undefined) z.groundHeart.set(k, s.h); else z.groundHeart.delete(k);
}

// The copies under the top one can never outnumber the copies lying there.
function trim(z: ZoneDO, itemId: string, roomId: string, st: Stamp[]): void {
  const lying = (z.ground.get(roomId) ?? []).filter((id) => id === itemId).length;
  while (st.length && st.length >= Math.max(1, lying)) st.shift();
}

// A copy lands: it goes on top, and whatever was on top keeps its own stamp underneath.
export function lay(z: ZoneDO, itemId: string, roomId: string, s: Stamp): void {
  const k = keyOf(itemId, roomId);
  const cur = top(z, k);
  if (cur) {
    const st = z.groundStack.get(k) ?? [];
    st.push(cur);
    trim(z, itemId, roomId, st);
    if (st.length) z.groundStack.set(k, st); else z.groundStack.delete(k);
  }
  setTop(z, k, s);
}

// A copy leaves: it takes the top stamp (or null, a piece the world laid), and the next comes up.
// Called once the copy is off the floor, so the copies still lying there bound
// what is kept: a copy that went some other way (rotted, crumbled) leaves no
// stamp behind for the next hand to inherit.
export function lift(z: ZoneDO, itemId: string, roomId: string): Stamp | null {
  const k = keyOf(itemId, roomId);
  const cur = top(z, k);
  const st = z.groundStack.get(k);
  const next = st?.pop();
  setTop(z, k, next ?? {});
  const lying = (z.ground.get(roomId) ?? []).filter((id) => id === itemId).length;
  if (!lying) { clear(z, itemId, roomId); return cur; }
  if (st) {
    while (st.length > lying - 1) st.shift();
    if (!st.length) z.groundStack.delete(k);
  }
  return cur;
}

// The copies waiting under the top one, for the sweeps that age every piece (rust, rotting hearts).
export function under(z: ZoneDO, itemId: string, roomId: string): Stamp[] {
  return z.groundStack.get(keyOf(itemId, roomId)) ?? [];
}

// Drop one waiting copy's stamp (that copy has left the floor some other way).
export function dropUnder(z: ZoneDO, itemId: string, roomId: string, s: Stamp): void {
  const k = keyOf(itemId, roomId);
  const st = z.groundStack.get(k);
  if (!st) return;
  const i = st.indexOf(s);
  if (i !== -1) st.splice(i, 1);
  if (!st.length) z.groundStack.delete(k);
}

// Every stamp on a key gone at once (the last copy left, or the room was wiped).
export function clear(z: ZoneDO, itemId: string, roomId: string): void {
  const k = keyOf(itemId, roomId);
  setTop(z, k, {});
  z.groundStack.delete(k);
  // The scavenger grace belongs to the pile, so keep it until the last copy leaves.
  z.groundFreshAt?.delete(k);
}
