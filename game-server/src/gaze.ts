// THE GAZE-HOUND (2026-12-22, the north road; new-countries-plan.md, "How they fight").
// It hunts by sight, alone. Meeting a person, it circles, and it does not come in while
// they stand steady and look at it. It comes in when they
//   - walk off (it runs them down, and the bite as it catches them is the opening blow,
//     half again as hard: chase.ts, creatureFirstStrike)
//   - are busy with something else
//   - are off balance, or under 60% of their health (HARRY_COMMIT_AT, the coyotes' mark)
// Strike it and it is an ordinary fight. It loses whoever it cannot see: in the dark with
// no light on them, or in thick cover. The pale courser is not lost in the dark.
import type { ZoneDO } from "./zone";
import type { Creature, Session } from "./zone-types";
import { cap } from "./zone-util";
import { pick, randInt } from "./rng";
import { HARRY_COMMIT_AT } from "./zone-data";
import { GAZE_HOUNDS } from "./north-life";
import { GROUND_OF } from "./mountain-ground";
import { SIG } from "./legendary";
import { eatingNow } from "./ai";
import * as chase from "./chase";

const HOUNDS = new Set(GAZE_HOUNDS);
const SEES_IN_DARK = new Set(["the-pale-courser"]);
const COVER = ["thicket", "wood", "reed"]; // the kinds of ground a person is lost to sight in
const LINE_MS: [number, number] = [12_000, 24_000];  // between one showing and the next
const NOTICE_MS = 3_000;                              // you have to have been here this long
const BORED_MS = 3 * 60_000;                          // and nobody is worth more than this

const CIRCLE_LINES = [
  "{a} goes round you at a walk, side-on, and never takes its eyes off you.",
  "{a} circles. Turn with it and it only goes on circling.",
  "{a} stops when you look straight at it, and stands, and waits.",
  "{a} has worked round toward your back. You turn, and it drifts wide again.",
];

export function circles(templateId: string): boolean { return HOUNDS.has(templateId); }

/** Is this person out of its sight where they stand? */
export function loses(z: ZoneDO, c: Creature, s: Session): boolean {
  if (!SEES_IN_DARK.has(c.templateId) && z.isDark(s.roomId) && !z.litFor(s)) return true;
  return (GROUND_OF.get(s.roomId) ?? []).some((k) => COVER.includes(k));
}

/** The openings it comes in on, standing in the same room as you. */
function open(c: Creature, s: Session): boolean {
  return !!s.staggered || s.hp < s.maxHp * HARRY_COMMIT_AT || (!!s.target && s.target !== c.id);
}

function drop(c: Creature): void { c.gaze = undefined; c.gazeSince = undefined; c.gazeAt = undefined; }

/** It is on somebody in this room, and stays by them rather than walking on. */
export function holds(z: ZoneDO, c: Creature): boolean {
  return !!c.gaze && z.sessions.get(c.gaze)?.roomId === c.roomId;
}

/** Every beat, for one hound. */
export async function tick(z: ZoneDO, c: Creature, now: number): Promise<void> {
  if (c.target) return drop(c); // a fight is a fight
  if (c.asleep || c.hp <= 0 || c.stunned || c.heldBy || c.holding || c.aloft !== undefined || eatingNow(c, now)) return drop(c);
  if (c.chase) return;
  const here = [...z.sessions.values()].filter((s) => s.roomId === c.roomId && s.hp > 0 && z.reachable(s) && !z.outOfWorld(s)
    && !z.wearsTrait(s, SIG.unstalked) && !loses(z, c, s) && now - (s.movedAt ?? 0) >= NOTICE_MS);
  if (!here.length) return drop(c);
  const tmpl = z.world!.mobTemplates.get(c.templateId);
  if (!tmpl) return;
  const name = cap(tmpl.name);
  const weak = here.find((s) => open(c, s));
  if (weak) {
    drop(c);
    c.target = weak.pubkey;
    if (!weak.target) weak.target = c.id;
    z.send(weak, `${name} comes in, all at once and without a sound.`, "seize big");
    z.roomFeed(c.roomId, `${name} runs in at ${weak.name}.`, weak.pubkey, false);
    z.refreshRoomCtx(c.roomId);
    return;
  }
  if (c.gazeSince !== undefined && now - c.gazeSince > BORED_MS) { // it has looked long enough, and goes about its day
    if (c.gaze) {
      z.roomFeed(c.roomId, `${name} stops circling, and looks away over the open ground.`, undefined, false);
      c.gaze = undefined;
      c.nextWanderAt = Math.min(c.nextWanderAt, now + randInt(5_000, 15_000));
      z.refreshRoomCtx(c.roomId);
    }
    return; // still here with it: it does not begin again until you part
  }
  const on = here.find((s) => s.pubkey === c.gaze) ?? here[0];
  if (c.gaze !== on.pubkey) {
    c.gaze = on.pubkey;
    c.gazeSince ??= now;
    c.gazeAt = now + randInt(...LINE_MS);
    z.send(on, `${name} has seen you. It comes round side-on, a few lengths off, and begins to circle.`, "dmgin");
    z.roomFeed(c.roomId, `${name} begins to circle ${on.name}.`, on.pubkey, false);
    z.refreshRoomCtx(c.roomId);
    return;
  }
  if (now < (c.gazeAt ?? 0)) return;
  c.gazeAt = now + randInt(...LINE_MS);
  z.send(on, pick(CIRCLE_LINES).replace("{a}", name));
}

/** A person has walked out of `from`: the hound that was circling them runs after. */
export function walkedOff(z: ZoneDO, s: Session, from: string, now: number): void {
  for (const c of z.creatures.values()) {
    if (c.gaze !== s.pubkey || c.roomId !== from || c.target || !circles(c.templateId)) continue;
    drop(c);
    if (!loses(z, c, s)) chase.lostYou(z, c, s, now);
  }
}
