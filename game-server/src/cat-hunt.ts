// UNTHANK'S CATS GO AFTER ITS RATS (2026-12-26). For the fun of it: a town cat is fed. On
// the part of its day a cat hunts in (unthank.catPlace, its `night` place) it now and then
// picks a yard with a rat in it, goes there, gets down and keeps still, and jumps. The rat
// mostly gets away. Now and then it does not, and lies where it fell for whatever eats the
// dead. The town loses one that way in a day and a night at the most, all three cats
// together, kept with the saved events so that a restart does not forget it. Only the
// town's own rats, in the yards they live in (north-rats.ts), and never one somebody is
// fighting. The dogs take no part.
import type { ZoneDO } from "./zone";
import type { Creature } from "./zone-types";
import type { Cat, CatFrame } from "./new-folk";
import { creatureMoves, preyFalls } from "./ai";
import { cap } from "./zone-util";
import { chance, pick, randInt } from "./rng";
import { DAY_CYCLE_MS } from "./zone-data";
import { UNTHANK_ROOMS } from "./north-life";
import { YARD_RATS, townRat } from "./north-rats";
import * as acts from "./town-acts";

const FIRST_MS = [2 * 60_000, 12 * 60_000] as const;   // into its hunting before it thinks of a yard
const AGAIN_MS = [15 * 60_000, 30 * 60_000] as const;  // ...and between one yard and the next
const STILL_MS = [20_000, 45_000] as const;            // down on its belly before the jump
const BORED_MS = 90_000;                               // no rat has come out by now: it goes
const AFTER_MS = [15_000, 30_000] as const, SITS_MS = [40_000, 70_000] as const;
const JUMP_MS = 1_200;
const CATCH_ODDS = 1 / 24, DEAF_ODDS = 1 / 80;
const DEAF = "the-white-cat";
const YARDS = YARD_RATS.map((r) => r.room).filter((r) => UNTHANK_ROOMS.has(r));

type Stage = "going" | "still" | "missed" | "caught";
interface Hunt { room: string; stage: Stage; at: number; until: number }
interface Book { on: Map<string, Hunt>; next: Map<string, number> }
const books = new WeakMap<ZoneDO, Book>();
function book(z: ZoneDO): Book {
  let b = books.get(z);
  if (!b) books.set(z, b = { on: new Map(), next: new Map() });
  return b;
}

// What each is at, in the words of a look and in a frame it is drawn in. The white one's
// hunting frame has her paw on something, so she waits in another until there is something.
const SHE: Record<string, [string, string]> = { "the-ginger-cat": ["He", "his"], "the-tabby": ["She", "her"], "the-white-cat": ["She", "her"] };
const CREEPS: Record<string, string> = {
  "the-ginger-cat": "The ginger cat goes down on his belly, and comes on a foot at a time, and stops.",
  "the-tabby": "The tabby goes along the foot of the wall until she is in the shadow of something, and then she is part of it.",
  "the-white-cat": "The white cat walks out to where everything can see her, sits down, and keeps very still.",
};
const MISSES: Record<string, string[]> = {
  "the-ginger-cat": ["The ginger cat jumps, all of him at once, and comes down with a thump where {R} was.", "The ginger cat goes from flat to flying, and {R} goes between his front feet."],
  "the-tabby": ["The tabby jumps, and has {R} under one paw, and then has not.", "The tabby shoots across the yard, turns in her own length, and is a tail behind {R}."],
  "the-white-cat": ["The white cat jumps. {R} left some time ago.", "The white cat lands with great care on a dead leaf. {R} goes the other way."],
};
const CATCHES: Record<string, string> = {
  "the-ginger-cat": "The ginger cat jumps, and there is one squeak. He puts {R} down, and gives it a push, and it does not get up.",
  "the-tabby": "The tabby jumps, and turns over twice with {R} in her claws, and then only one of them is moving.",
  "the-white-cat": "The white cat puts out one paw, and {R} runs under it. She looks as surprised as anybody. It does not get up.",
};

// What each does now and then while it is there ({A}), where the frame's own lines (town-acts.ts)
// are of a cat with nothing on its mind. A cat in the "wait" frame has a mew to go with them.
const MISSED = ["{A} says one word, to the wall.", "{A} washes a foot, all the way up, and then the other one."];
const CAUGHT = ["{A} pushes the rat with one paw, and says something to it.", "{A} looks at the rat, and round at the yard, and at the rat."];
const DEAF_STILL = ["{A} says one word, much too loudly, for a cat that is hiding.", "{A} leans forward the width of a whisker, and thinks nobody saw."];

/** The yard it is out after, if it is. */
export const yardOf = (z: ZoneDO, c: Cat): string | undefined => books.get(z)?.on.get(c.id)?.room;
/** What it is at in the yard, once there. */
export function doing(z: ZoneDO, c: Cat, room: string): { frame: CatFrame; words: string; look: string; lines?: string[] } | undefined {
  const h = books.get(z)?.on.get(c.id);
  if (!h || h.room !== room || h.stage === "going") return undefined;
  const [He, his] = SHE[c.id]!, deaf = c.id === DEAF;
  if (h.stage === "missed") return { frame: "wait", words: "sitting up very straight, looking at nothing", look: `${He} is looking at a wall, as if that was what ${He.toLowerCase()} came for.`, lines: MISSED };
  if (h.stage === "caught") return { frame: deaf ? "hunt" : "wait", words: deaf ? "sitting with a paw on a dead rat" : "sitting beside a dead rat, looking somewhere else", look: `${He} has a rat by ${his} feet, and no more use for it.`, lines: deaf ? undefined : CAUGHT };
  return deaf ? { frame: "wait", words: "sitting very upright in the open, keeping still", look: "She is sitting where everything can see her, watching the bottom of a wall.", lines: DEAF_STILL }
    : { frame: "hunt", words: "flat on the ground, keeping perfectly still", look: `${He} is flat to the ground. ${He} does not look round.` };
}

const inFight = (z: ZoneDO, c: Creature): boolean => !!c.target || !!c.heldBy || [...z.sessions.values()].some((s) => s.target === c.id);
const fair = (z: ZoneDO, c: Creature): boolean => townRat(c) && c.hp > 0 && !inFight(z, c);

const today = (now: number): number => Math.floor(now / DAY_CYCLE_MS);
/** Has the town lost its one already? */
const taken = (z: ZoneDO, now: number): boolean => z.events.get("townrat")?.data === String(today(now));

/** Once each beat of the town, for one cat. `at` is where it is, and `out` whether this is its
 *  hour for hunting (and it is dry, and nothing has put its back up). `show` draws it in a
 *  frame for a moment. */
export function tick(z: ZoneDO, c: Cat, at: string | null, out: boolean, now: number, show: (frame: string, ms: number) => void): void {
  const b = book(z), h = b.on.get(c.id);
  if (!out) {
    if (h) { b.on.delete(c.id); if (at === h.room) z.refreshRoomCtx(at); }
    b.next.delete(c.id);
    return;
  }
  if (!h) {
    const due = b.next.get(c.id);
    if (due === undefined) { b.next.set(c.id, now + randInt(...FIRST_MS)); return; }
    if (now < due) return;
    b.next.set(c.id, now + randInt(...AGAIN_MS));
    if (at !== c.night) return;
    const held = new Set([...b.on.values()].map((o) => o.room)), yards = new Set<string>();
    for (const r of z.creatures.values()) if (YARDS.includes(r.roomId) && !held.has(r.roomId) && fair(z, r)) yards.add(r.roomId);
    if (yards.size) b.on.set(c.id, { room: pick([...yards]), stage: "going", at: now, until: 0 });
    return;
  }
  if (h.stage === "going") {
    if (at !== h.room) return;
    Object.assign(h, { stage: "still", at: now, until: now + randInt(...STILL_MS) });
    acts.tell(z, h.room, CREEPS[c.id]!, "leaves", "feed");
    z.refreshRoomCtx(h.room);
    return;
  }
  if (now < h.until) return;
  if (h.stage === "still") {
    const rat = z.creaturesInRoom(h.room).find((r) => fair(z, r));
    if (rat) return jump(z, c, h, rat, now, show);
    if (now - h.at < BORED_MS) return;
  }
  b.on.delete(c.id); // done here, and it goes back to where it was
  b.next.set(c.id, now + randInt(...AGAIN_MS));
  z.refreshRoomCtx(h.room);
}

function jump(z: ZoneDO, c: Cat, h: Hunt, rat: Creature, now: number, show: (frame: string, ms: number) => void): void {
  const vt = z.world!.mobTemplates.get(rat.templateId)!, name = vt.name.replace(/^an? /, "the ");
  const got = !taken(z, now) && chance(c.id === DEAF ? DEAF_ODDS : CATCH_ODDS);
  const line = (got ? CATCHES[c.id]! : pick(MISSES[c.id]!)).replace(/(^|\. )\{R\}/, (_, p) => p + cap(name)).replace("{R}", name);
  const heard = got ? "Something lands on something close by. There is one squeak." : "Something lands close by, with a thump, and something squeaks.";
  Object.assign(h, { stage: got ? "caught" : "missed", at: now, until: now + (got ? randInt(...SITS_MS) : randInt(...AFTER_MS)) });
  z.roomFeed(h.room, (s) => z.litFor(s) ? line : heard, undefined, false, "feed sfx-pads");
  if (!got || c.id !== DEAF) show("move-b", JUMP_MS); // she only put a paw out
  if (!got) { void creatureMoves(z, rat, now, "flee", false).catch((e) => console.error("cat-hunt", e)); return; }
  z.roomSound(h.room, "There is a scuffle {dir}, and one squeak.", undefined, undefined, false, { mob: rat.templateId, act: "scurry" });
  z.events.set("townrat", { phase: "idle", until: Number.MAX_SAFE_INTEGER, data: String(today(now)) });
  preyFalls(z, rat, vt, undefined, now);
  z.markSimDirty();
  z.refreshRoomCtx(h.room);
}
