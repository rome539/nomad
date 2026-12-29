// WHAT THE PEOPLE OF UNTHANK KNOW, AND SAY TO EACH OTHER (2026-12-28). Where they go is
// town-life.ts. This is what passes between them when they meet:
//
//   news       something that happened: a nomad dead on the road, a farm lost or won back, who
//              put wood by, what was killed at the bar. Whoever was there has it first, and it
//              goes from one to another when they are in a room together. Till it has got to
//              somebody they have nothing to say about it
//   the talk   two of them, and you in the room to overhear it. It is told in place of what one
//              of them is at (town-acts.ts), so that the town is no louder for it
//   a row      one pair at a time falls out, does not speak, and mends it (town-life.QUARRELS)
//   who you are  a stranger, somebody who keeps turning up, or somebody who has fed the town
//
// Saved in the events under "towntalk": a dozen pieces of news with who has each, and how many
// days each nomad has been spoken to. Written only when one of those changes.
import type { ZoneDO } from "./zone";
import { chance, pick } from "./rng";
import { DAY_CYCLE_MS } from "./zone-data";
import type { Row } from "./town-life";

export type NewsKind = "died" | "killed" | "slain" | "beast" | "stores" | "fed" | "up" | "down" | "bridge-up" | "bridge-down" | "struck" | "raid";
/** `at` is by the world's own clock (country.ran), so that nothing goes stale with nobody on. `knows` has a bit to each of them. */
export interface News { k: NewsKind; who: string; what: string; room: string; at: number; knows: number; n: number }
interface Book { news: News[]; known: Record<string, [days: number, last: number]>; n: number }

const STALE_MS = 24 * 3_600_000, KEEPS = 12, KNOWN = 120;
const books = new WeakMap<ZoneDO, { raw: string; b: Book }>();
function book(z: ZoneDO): Book {
  const raw = z.events?.get("towntalk")?.data ?? "";
  let c = books.get(z);
  if (!c || c.raw !== raw) {
    let b: Book = { news: [], known: {}, n: 0 };
    try { const x = raw && JSON.parse(raw); if (x?.news && x.known) b = x; } catch { /* a fresh one */ }
    books.set(z, c = { raw, b });
  }
  return c.b;
}
function keep(z: ZoneDO, b: Book): void {
  if (!z.events) return;
  const raw = JSON.stringify(b);
  books.set(z, { raw, b });
  z.events.set("towntalk", { phase: "idle", until: Number.MAX_SAFE_INTEGER, data: raw });
  z.markSimDirty?.();
}
/** Something has happened that they would talk about. Nobody has it yet: `seen` says who was there, on their next beat. */
export function hear(z: ZoneDO, k: NewsKind, who: string, what: string, room: string): void {
  const at = z.country?.ran;
  if (at === undefined) return;
  const b = book(z);
  if ((k === "stores" || k === "fed" || k === "beast") && b.news.some((x) => x.k === k && x.who === who && at - x.at < STALE_MS / 4)) return; // once is enough of the same from the same
  b.news = [...b.news.filter((x) => at - x.at < STALE_MS), { k, who, what, room, at, knows: 0, n: ++b.n }].slice(-KEEPS);
  keep(z, b);
}
const fresh = (z: ZoneDO): News[] => { const ran = z.country?.ran ?? 0; return book(z).news.filter((x) => ran - x.at < STALE_MS); };
/** Who would have it first, when none of them was there to see it. */
const FIRST: Record<NewsKind, string> = { died: "the-reeve", killed: "the-reeve", slain: "the-old-drover", beast: "the-skinner", stores: "the-wright", fed: "the-alewife", up: "the-reeve", down: "the-reeve", "bridge-up": "the-wright", "bridge-down": "the-wright", struck: "the-reeve", raid: "the-old-farmer" };
export type Bit = (id: string) => number;
/** News that nobody has yet goes to whoever was in the room; and from each to whoever they are with. */
export function spread(z: ZoneDO, rooms: Map<string, string[]>, bit: Bit): void {
  const all = fresh(z);
  if (!all.length) return;
  let any = false;
  for (const x of all) {
    if (!x.knows) { for (const id of rooms.get(x.room) ?? [FIRST[x.k]]) x.knows |= bit(id); any = true; continue; }
    for (const ids of rooms.values()) {
      if (ids.length < 2 || !ids.some((id) => x.knows & bit(id))) continue;
      for (const id of ids) if (!(x.knows & bit(id)) && chance(0.12)) { x.knows |= bit(id); any = true; }
    }
  }
  if (any) keep(z, book(z));
}

// ---- the news, in words -----------------------------------------------------------------------------
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
/** What is said, in two halves with whoever is saying it between them. */
const TOLD: Record<NewsKind, [string, string][]> = {
  died: [["{who} is dead", "It was at {where}, and {what} did it. I'd only the name to go on."], ["They've found {who}, at {where}", "It was {what}. You'd think they'd go round."], ["That was {who}, at {where}", "{What}, they say. Somebody ought to have told them."]],
  killed: [["{who} was killed at {where}", "It was {what} that did it. Not an animal. One of their own, off the same road."], ["You heard about {who}", "{What} did that, at {where}. I'd not turn my back on that one."]],
  slain: [["{What} is dead", "It was {who}, at {where}. I had them tell me it twice."], ["{who} has killed {what}", "At {where}. I'd like to have seen it. From a good way off."]],
  beast: [["{who} killed {what}, by {where}", "That's one the dogs can stop on about."], ["There was {what} came in close, by {where}", "{who} saw to it. I went and looked, after."]],
  stores: [["{who} put {what} by, in the yard", "For the town. I waited to hear what was wanted for it, and nothing was."], ["That's {who}'s, some of that in the yard", "Carried it in and went off again. Didn't stop to be thanked."]],
  fed: [["{who} brought food in, for the pot", "Nobody had asked. That's what I keep coming back to."], ["You'll have {who} to thank for some of what's in the pot", "I thought you ought to know it."]],
  up: [["{What}", "That's how it's put down in the book, and it was no small thing getting it there."], ["You'll have heard", "{What}. I went and looked, to be sure of it."]],
  down: [["{What}", "That's how it's put down in the book. I'd sooner it wasn't."], ["You'll have heard", "{What}. I don't know what there is to say about it."]],
  "bridge-up": [["The bridge is up", "You can stop in the middle of it and there's something under you."], ["There's a cart been over the bridge", "Over it. Not round."]],
  "bridge-down": [["The river's had the bridge again", "All but the beams. We were most of a season's timber into that."], ["The bridge is gone", "I heard it go. I thought it was something else."]],
  struck: [["{who} raised a hand to {what}", "In the town, and in front of people. I'd shut the door on that one, if I were you."], ["You want to watch for {who}", "Struck {what}, and for nothing."]],
  raid: [["They got what they came for, at the farms", "I've had it from three people, and there were more of them every time."], ["They've been at the farms again", "It'll be a thin while. You'll see it in the bowls."]],
};
/** ...and to the one whose doing it was. */
const YOURS: Partial<Record<NewsKind, [string, string]>> = {
  slain: ["That was you, with {what}", "I heard. I'd thought you'd be taller."], beast: ["That was you, with {what}", "Well. The dogs are obliged to you."],
  stores: ["I heard what you put by in the yard", "It goes round, a thing like that."], fed: ["I heard what you brought in for the pot", "It goes round, a thing like that."],
};
const GOOD = new Set<NewsKind>(["slain", "beast", "stores", "fed", "up", "bridge-up"]);
const SAID_GOOD = ["Well. That's something.", "Go on. Did they?", "I'll believe that when I've seen it. No, I will. I'll go and see it.", "Somebody ought to say so to them.", "That's the best I've heard since the last one."];
const SAID_BAD = ["No. Who told you that?", "I'd heard. I didn't like to be the one to say.", "Does the reeve know?", "I wondered why it had gone quiet.", "Well. We're still here."];
function told(z: ZoneDO, x: News, by: [string, string], room?: string): [string, string] {
  if (x.room === room) by = by.map((s) => s.replace(/\b(?:at|by) \{where\}/g, "here").replace(/\bAt \{where\}/g, "Here")) as [string, string]; // told where it happened
  const where = (z.world?.rooms.get(x.room)?.name ?? "the road").replace(/^The /, "the "), what = x.what || "nobody saw what";
  const fill = (s: string): string => s.replace(/\{who\}/g, () => x.who).replace(/\{what\}/g, () => what).replace(/\{What\}/g, () => cap(what)).replace(/\{where\}/g, () => where);
  return [cap(fill(by[0])), fill(by[1])];
}
// An ID can suppress a repeat only while the news is still circulating.
export function trimHeard(z: ZoneDO, listeners: Map<string, Set<number>>): void {
  const current = fresh(z);
  if (!current.length) { listeners.clear(); return; }
  const live = new Set(current.map(x => x.n));
  for (const [pk, heard] of listeners) {
    for (const id of heard) if (!live.has(id)) heard.delete(id);
    if (!heard.size) listeners.delete(pk);
  }
}
/** What this one could tell this nomad that they have not had from anybody: `had` is what they have. */
export function gossip(z: ZoneDO, name: string, mine: number, had: Set<number>, nomad: string, room?: string): string | null {
  const news = book(z).news, ran = z.country?.ran ?? 0;
  let x: News | undefined;
  for (let i = news.length - 1; i >= 0; i--) {
    const n = news[i];
    if (ran - n.at < STALE_MS && (n.knows & mine) && !had.has(n.n) && (n.who !== nomad || YOURS[n.k])) { x = n; break; }
  }
  if (!x) return null;
  // News is appended in increasing ID order. Only trim between sweeps if
  // another story would overflow this listener's twelve-story window.
  if (had.size >= KEEPS) for (const id of had) if (id < news[0].n) had.delete(id);
  had.add(x.n);
  const [a, b] = told(z, x, x.who === nomad ? YOURS[x.k]! : pick(TOLD[x.k]), room);
  return `"${a}," says ${name}. "${b}"`;
}

// ---- what can only be said in one place ---------------------------------------------------------------
// Any of them may be on a call, at the market, on the grass or on the way somewhere when they speak. So a
// line names what it means ("my wire", "the pot"), or it is in here by a piece of it: where it may be said,
// and, for one that somebody would be waiting for, what is said anywhere else. The green is the market's:
// the pot and the wire are out on it that day, and no other.
export interface Stood { room: string; under: boolean; market: boolean }
const HEARTH = "the-alehouse", GREEN = "the-town-green", SKINS = "the-skin-yard";
export const PLACED: [piece: string, where: string[] | "in" | "out" | { not: string[] }, instead?: string][] = [
  ["does not look at the hill", "out"],
  ["has her back to the hill", "out", "The reeve does not look toward the door. \"I don't hear it,\" she says. \"Nor do you.\""],
  ["Not that seat", [HEARTH]], ["Those mugs are people's", [HEARTH]], ["They want turning", ["the-alehouse-yard"]],
  ["getting to look like yours", [HEARTH, GREEN], "\"I was just thinking somebody would want feeding,\" says the alewife. \"And there you are.\""],
  ["Not over my pot", [HEARTH, GREEN], "\"Not me,\" says the alewife. \"I've to be able to taste.\""],
  ["see you sat down", [HEARTH, "the-bonesetters", "the-physic-garden"], "\"Stand still, {N},\" says the bonesetter, and walks all the way round you. \"No, there's nothing wrong with you. I just like to see it.\""],
  ["Mind the,", ["the-timber-yard", "the-wrights-shop"], "\"You're not in the way,\" says the wright, which is a good deal, from her."],
  ["There's a smithy on the east street", { not: ["the-smithless-forge", "the-east-street"] }],
  ["Take a heel", ["the-bakers-step", "the-bakehouse"]], ["I fill those too", ["the-lamplighters-house"]],
  ["Mind the step", ["the-island-landing", "the-island-house"]], ["That's not muck", ["the-muck-heap"]],
  ["seen you a long way off", "out", "\"{N},\" says the goatherd, after a time. \"I've still got it.\""],
  // between two of them
  ["holding that pen wrong", ["unthank-reeves-house"]], ["never a deer", [SKINS, GREEN]], ["left it in too long", [SKINS]],
  ["The wall isn't", "in"], ["That share's had it", ["the-anvil-yard", "the-smiths-house"]], ["my last stop", ["the-bakehouse", "the-bakers-step"]],
  ["One short", "out"], ["knocking on a cheese", ["inside-the-cheese-hut", "inside-the-middle-hut"]], ["Is that you, or the pot", [HEARTH, GREEN]],
];
/** The line, if it can be said here; what is said here instead of it; or null. */
export function fits(line: string, here?: Stood): string | null {
  const p = here && PLACED.find(([piece]) => line.includes(piece));
  if (!p) return line;
  const w = p[1], ok = w === "in" ? here.under : w === "out" ? !here.under : Array.isArray(w) ? w.includes(here.room) && (here.room !== GREEN || here.market) : !w.not.includes(here.room);
  return ok ? line : p[2] ?? null;
}

// ---- two of them, and nobody minding you -------------------------------------------------------------
type Two = { id: string; name: string };
/** By the pair, in the order the names are in. {A} is the first. */
export const BANTER: Record<string, string[]> = {
  "the-reeve|the-bonesetter": ["\"You're holding that pen wrong,\" {B} tells {A}. \"It's not the pen,\" says {A}. \"It's what I have to write with it.\"", "\"How many did you see to this week?\" {A} asks. \"More than you'll need to write down,\" says {B}."],
  "the-reeve|the-old-farmer": ["\"Eight chairs, still?\" {A} asks. \"Eight,\" says {B}. {A} nods, as if it had been written down somewhere.", "\"You could send me a count of the pigs,\" says {A}. \"I could,\" says {B}, and that seems to be the end of it."],
  "the-skinner|the-old-drover": ["\"That was never a deer,\" says {B}. {A} thinks about it. \"It was sold to me as a deer,\" he says.", "\"I had a coat off your father,\" says {B}. \"Is that it?\" says {A}. \"This?\" says {B}. \"This is older than that.\""],
  "the-skinner|the-tanner": ["\"You've left it in too long,\" says {B}. \"I've left it in as long as it wants,\" says {A}. They both look at their hands.", "\"Do you ever get it off?\" {B} asks. \"What?\" says {A}. {B} holds up her arms. \"Oh,\" says {A}. \"No.\""],
  "the-bonesetter|the-smith": ["\"Show me,\" says {A}. {B} holds a hand out, and turns it over. \"That's not a burn,\" says {A}, \"that's a habit.\"", "\"You could make me a smaller hook,\" says {A}. \"What's it for?\" asks {B}. {A} tells him. {B} says that he will think about it."],
  "the-old-drover|the-carter": ["\"What do you do when they won't go?\" {A} asks. \"It's a cart,\" says {B}. \"Aye,\" says {A}. \"But what do you do?\"", "\"There was a good stone at that turn,\" says {A}. \"I've met it,\" says {B}."],
  "the-wright|the-smith": ["\"I need forty,\" says {A}. \"Forty what?\" says {B}. {A} holds up a peg. \"In iron,\" she says. {B} sighs, and is plainly pleased.", "\"Is that straight?\" {A} asks. {B} shuts one eye. \"It's straight,\" he says. \"The wall isn't.\""],
  "the-wright|the-ploughwoman": ["\"The beam's gone again,\" says {B}. \"Which?\" says {A}. \"The one you said would see us both out,\" says {B}.", "\"If you all five pulled the same way,\" says {A}. \"We do,\" says {B}. \"It's the ground that doesn't.\""],
  "the-wright|the-tanner": ["\"What would you put on a rope to keep the wet out?\" {A} asks. \"What have you got?\" says {B}. \"Wet,\" says {A}."],
  "the-wright|the-carter": ["\"How wide are you?\" {A} asks. \"Me?\" says {B}. \"The cart,\" says {A}. She has already begun to draw it.", "\"Would you take it over?\" {A} asks. \"Loaded?\" says {B}. They think about the bridge for a while, not in the same way."],
  "the-smith|the-ploughwoman": ["\"That share's had it,\" says {A}. \"It's had us,\" says {B}. \"Can you do anything?\" {A} is already looking at it."],
  "the-baker|the-lamplighter": ["\"You're my last stop,\" says {B}. \"There's only the one lamp,\" says {A}. \"Then you're my second,\" says {B}.", "\"Is it still lit?\" {A} asks. {B} looks at her as if she had asked after his mother. \"It's lit,\" he says."],
  "the-lamplighter|the-smith": ["\"Could you make a hinge the size of a fingernail?\" {A} asks. {B} looks at his fingernail, and then at {A}'s. \"Whose?\" he says."],
  "the-old-farmer|the-widow": ["\"You blew that horn for a dog,\" says {A}. \"I blew it for something at the window,\" says {B}. \"It was a dog, this time.\"", "\"You could have one of the chairs,\" says {A}. \"I could,\" says {B}. Neither of them says which."],
  "the-old-farmer|the-young-farmer": ["\"You want to sleep,\" says {A}. \"I do sleep,\" says {B}. \"With your boots on,\" says {A}. \"I've seen the bed.\"", "\"I'd five ricks burn, the once,\" says {A}. {B} looks round. \"What did you do?\" he asks. \"Cut hay,\" says {A}."],
  "the-weaver|the-widow": ["\"That's my grey,\" says {A}, with the edge of {B}'s sleeve between her fingers. \"It was,\" says {B}. \"It's been my grey for eleven years.\"", "\"They don't come to you because you've nothing at the front,\" says {B}. \"I know,\" says {A}. \"I put it at the back.\""],
  "the-weaver|the-young-farmer": ["{A} turns {B}'s hand over and looks at it. \"It's healed,\" says {B}. \"It's shut,\" says {A}. \"That's not the same.\"", "\"You could plant something in that pen,\" says {A}. \"I've flowers in it,\" says {B}. \"I know,\" says {A}. \"I meant to eat.\""],
  "the-goat-wife|the-goatherd": ["\"One short,\" says {A}. \"She's behind you,\" says {B}. {A} does not turn round. \"I know where she is,\" she says.", "\"This one's sulked,\" says {A}, knocking on a cheese. {B} thinks. \"Which side?\" he says."],
};
/** When they have not anything of their own to say to one another. */
export const ANYBODY = [
  "\"Is that you, or the pot?\" {A} asks. \"Me, I think,\" says {B}.",
  "\"You've something on your back,\" {A} tells {B}. \"I know,\" says {B}. \"It's been there a week.\"",
  "\"I had something to tell you,\" says {A}. {B} waits. \"No,\" says {A}. \"It's gone.\"",
  "\"Are you well?\" {A} asks. \"I'm up,\" says {B}.",
  "\"Did you ever give me that back?\" {A} asks. \"What?\" says {B}. \"If you don't know, you didn't,\" says {A}.",
];
/** The rows, in the order of town-life.QUARRELS: how it begins, what each says of the other while it lasts, and how it is mended. */
export const ROWS: { falls: string; of: [string, string]; mends: string }[] = [
  { falls: "\"There's a nail in it,\" says {B}. \"It wanted a nail,\" says {A}. \"It wanted a peg!\" says {B}, and it goes on from there, and does not get any quieter.", of: ["\"I'll not say a word about her,\" says the smith. \"It was a good nail.\"", "\"I've nothing against him,\" says the wright. \"Or nails. Where nails go.\""], mends: "{B} holds something out on the flat of her hand. It is a nail. \"It held,\" she says. \"It would,\" says {A}, and that is all either of them says about it." },
  { falls: "\"I have it down as eleven sacks,\" says {A}. \"It was ten,\" says {B}. \"I carried them.\" \"Then where,\" says {A}, \"is the other one?\" And neither of them says anything, as loudly as they can.", of: ["\"There are ten sacks in the store,\" says the reeve. \"I have written down eleven. I don't write things down wrong.\"", "\"She's put me in the book for a sack I never had,\" says the carter. \"In the book! In ink!\""], mends: "\"It was a one,\" says {A}, not loudly. \"I had made a one, and then I had made it again.\" {B} says that anybody might. She has him watch while she crosses it out." },
  { falls: "\"You moved my hides,\" says {A}. \"They wanted moving,\" says {B}. \"They were mine to move,\" says {A}. There is a silence, and it has a smell.", of: ["\"There's a way of doing it,\" says the skinner, \"and there's her way of doing it.\"", "\"Nine years he's done it the one way,\" says the tanner. \"I moved them a yard. A yard!\""], mends: "\"They took better where you'd put them,\" says {A}, to his boots. \"I know they did,\" says {B}, and moves over to make room for him." },
  { falls: "\"Your pig,\" says {B}, \"has been through my beans.\" \"Which pig?\" says {A}. \"The one with beans in it,\" says {B}, and her voice is quite level, and he goes red to the ear.", of: ["\"She says it was my pig,\" says the old farmer. \"I asked him. He says not.\"", "\"I'm not speaking to him,\" says the widow. \"I've told him so.\""], mends: "{A} has a bag with him, and puts it down by {B}, and looks somewhere else. It is beans. \"He's sorry,\" he says. \"The pig,\" he says." },
  { falls: "\"You let it go out,\" says {B}. \"I never have,\" says {A}. \"I was up,\" says {B}. \"I'm always up. It was out.\" He has gone quite white, and he puts his hat on.", of: ["\"It has never been out,\" says the lamplighter. \"Not here. I should know if it had been out.\"", "\"I only said it was out,\" says the baker. \"I could see it wasn't there. I wish I'd not been looking.\""], mends: "\"There was a moth,\" says {A}. \"A big one. It got in at the pane I've no glass for.\" \"Oh, well,\" says {B}, \"a moth,\" and gives him the end off a loaf." },
  { falls: "\"I made that for your back,\" says {A}, \"and you've made buckets of it.\" \"It holds water,\" says {B}. \"I know it holds water!\" says {A}. \"I made it!\"", of: ["\"Eleven days, that cloth,\" says the weaver. \"He's put it round a bucket.\"", "\"It was the best thing I had to put round it,\" says the young farmer. \"I thought she'd see that.\""], mends: "{A} puts a piece of cloth into {B}'s hands. It is coarse, and it has a loop at each corner. \"That's for buckets,\" she says. \"Now give me the other one.\"" },
  { falls: "\"You pulled it when I'd said to rest it,\" says {A}. \"There's five of us or there's none,\" says {B}. \"Then there's none!\" says {A}, and you could have heard it from the road.", of: ["\"I tell people to rest,\" says the bonesetter. \"I don't know why. I might as well tell the plough.\"", "\"He said a week,\" says the ploughwoman. \"You can't say a week to a field.\""], mends: "\"Go on, then,\" says {B}, and turns her back to him, and {A} puts a thumb to her shoulder. Something goes over with a click. \"A week,\" he says. \"Four days,\" says {B}. \"Four days,\" says {A}." },
];
/** What has been said today: nobody says the same thing twice in a day. */
const today = new WeakMap<ZoneDO, { day: number; said: Set<string> }>();
function saidOn(z: ZoneDO, day: number): Set<string> {
  let t = today.get(z);
  if (!t || t.day !== day) today.set(z, t = { day, said: new Set() });
  return t.said;
}
export const pairKey = (a: string, b: string): string => BANTER[`${a}|${b}`] ? `${a}|${b}` : BANTER[`${b}|${a}`] ? `${b}|${a}` : "";
/** Something for two of these to say to one another, and which two. Null: nothing just now. */
export function between(z: ZoneDO, here: Two[], bit: Bit, row: Row | null, day: number, at?: Stood): { line: string; two: [Two, Two] } | null {
  if (here.length < 2) return null;
  const by = (id: string): Two | undefined => here.find((p) => p.id === id);
  // a name after a full stop has its capital; after a question or a shout only if it is not who said it
  const say = (line: string, a: Two, b: Two): { line: string; two: [Two, Two] } => ({ line: line.replace(/(^|\. |\." |[?!]"? (?!\{[AB]\} (?:asks|says|tells)))\{([AB])\}/g, (_m, s: string, w: string) => s + cap(w === "A" ? a.name : b.name)).replace(/\{A\}/g, a.name).replace(/\{B\}/g, b.name), two: [a, b] });
  const said = saidOn(z, day), apart = row && row.state !== "mends" ? row.pair : null;
  if (row && row.state !== "cold") { // it is only fallen into, and only mended, the once
    const a = by(row.pair[0]), b = by(row.pair[1]);
    if (a && b && !said.has(row.state)) { said.add(row.state); return say(ROWS[row.nth]![row.state], a, b); }
  }
  const pairs: [Two, Two][] = [];
  for (const a of here) for (const b of here) if (a !== b && !(apart?.includes(a.id) && apart.includes(b.id))) pairs.push([a, b]);
  if (!pairs.length) return null;
  const x = [...fresh(z)].reverse().find((n) => pairs.some(([a, b]) => n.knows & bit(a.id) && !(n.knows & bit(b.id))));
  if (x) {
    const [a, b] = pick(pairs.filter(([p, q]) => x.knows & bit(p.id) && !(x.knows & bit(q.id))));
    x.knows |= bit(b.id);
    keep(z, book(z));
    const [s1, s2] = told(z, x, pick(TOLD[x.k]), at?.room);
    const back = pick(GOOD.has(x.k) ? SAID_GOOD : SAID_BAD).replace(/\.$/, ",");
    return { line: `"${s1}," ${a.name} tells ${b.name}. "${s2}" "${back}" says ${b.name}.`, two: [a, b] };
  }
  const own = pairs.flatMap(([a, b]) => (BANTER[`${a.id}|${b.id}`] ?? []).filter((line) => !said.has(line) && fits(line, at)).map((line) => ({ line, a, b })));
  if (own.length && chance(0.6)) { const o = pick(own); said.add(o.line); return say(o.line, o.a, o.b); }
  if (chance(0.5)) return null; // most of the time they just get on
  const any = ANYBODY.filter((line) => !said.has(line) && fits(line, at));
  if (!any.length) return null;
  const [a, b] = pick(pairs), line = pick(any);
  said.add(line);
  return say(line, a, b);
}

// ---- who you are to them ----------------------------------------------------------------------------
const dayOf = (now: number): number => Math.floor(now / DAY_CYCLE_MS), short = (pk: string): string => pk.slice(0, 12);
const DAYS_KNOWN = 4;
/** One of them has spoken to this nomad: a day of being about the town. */
export function met(z: ZoneDO, pk: string, now: number): void {
  const b = book(z), key = short(pk), k = b.known[key], day = dayOf(now);
  if (k?.[1] === day) return;
  b.known[key] = [Math.min(99, (k?.[0] ?? 0) + 1), day];
  const all = Object.entries(b.known);
  if (all.length > KNOWN) b.known = Object.fromEntries(all.sort((p, q) => q[1][1] - p[1][1]).slice(0, KNOWN)); // the longest away go first
  keep(z, b);
}
export const familiar = (z: ZoneDO, pk: string): boolean => (book(z).known[short(pk)]?.[0] ?? 0) >= DAYS_KNOWN;
/** [to somebody who keeps turning up, to somebody who has fed or stocked the town this week]. {N} is the nomad. */
export const GREETS: Record<string, [string, string]> = {
  "the-reeve": ["\"You again,\" the reeve says, and it is not unkind. \"I've stopped writing down which way you came.\"", "\"{N},\" says the reeve. \"There's a page with what you've brought us on it. I don't show people. I'm telling you it's there.\""],
  "the-skinner": ["\"I know those boots,\" says the skinner, before he has looked any higher.", "\"{N},\" says the skinner. He wipes his hand down his apron, looks at it, and thinks better of holding it out. \"Well. You know.\""],
  "the-bonesetter": ["\"You're walking better,\" the bonesetter says. \"Or I've got used to it.\"", "\"Sit down, {N},\" says the bonesetter. \"No, there's nothing wrong with you. I just like to see you sat down.\""],
  "the-alewife": ["\"There's a bowl been getting to look like yours,\" says the alewife.", "\"{N}!\" says the alewife. \"There's a mug on my shelf with nobody's name on it. I'm only mentioning it.\""],
  "the-old-drover": ["\"Still going up and down it, then,\" says the old drover. \"Good. A road likes that.\"", "\"Here's {N},\" says the old drover, to nobody, as if he were counting you through a gate."],
  "the-wright": ["\"Mind the,\" says the wright, and sees who it is. \"No. You know where it is.\"", "\"{N},\" says the wright. She knocks on your shoulder with two knuckles and listens. \"Sound,\" she says."],
  "the-old-farmer": ["The old farmer looks round, and stops standing up so straight. \"Oh, it's you,\" he says.", "\"{N},\" says the old farmer. \"If I'd another pig to name, I'd ask you first. I'd not ask you after.\""],
  "the-weaver": ["The weaver has the edge of your sleeve between finger and thumb. \"You've worn that,\" she says. \"Good.\"", "\"Turn round, {N},\" says the weaver. She measures you across the back with her eye, and does not say what for."],
  "the-young-farmer": ["\"I thought it was one of them,\" says the young farmer. \"Then I thought, no, I know that walk.\"", "\"{N},\" the young farmer says. He stops looking past you to say it."],
  "the-widow": ["The widow has let you come up on the side she was not watching. It takes you a moment to see it.", "\"{N},\" says the widow. \"If you hear the horn, you needn't come. I'm only saying that you're on the list.\""],
  "the-smith": ["\"Now then,\" says the smith, quite quietly, as if you had been in and out all day.", "\"{N},\" says the smith. \"If there's anything of yours comes loose. You don't have to ask. Well. You have to tell me.\""],
  "the-baker": ["\"You're up,\" says the baker. \"You're always up. I've started doing one over, in case.\"", "\"Here's {N},\" says the baker, and holds the thumb up. \"That's the same as everybody gets. I pressed it harder.\""],
  "the-lamplighter": ["\"I look out for you,\" says the lamplighter. \"I look out for everybody. But I'd got as far as wondering.\"", "\"{N},\" says the lamplighter. \"I did your side of the glass this week.\" He seems to think that there is a side of it that is yours."],
  "the-boat-keeper": ["\"You came back, then,\" says the boat-keeper. \"I count. I don't say anything. I count.\"", "\"{N},\" says the boat-keeper. \"Sit in the middle. I'd tell anybody that. I'm telling you twice.\""],
  "the-islander": ["\"It's,\" says the islander. \"It's you. There! I had that ready.\"", "\"{N},\" says the islander, all in one go, and looks as if he might say it again."],
  "the-tanner": ["\"You don't stand off,\" says the tanner. \"I'd noticed. Most stand over there.\"", "\"{N},\" says the tanner. \"They gave me a key. I dare say they'll be giving you one. You want to have something ready to say.\""],
  "the-carter": ["\"There's a face!\" says the carter. \"I've passed you more than I've passed the milestone.\"", "\"{N}!\" says the carter. \"I don't carry people. I'd think about it.\""],
  "the-goat-wife": ["\"You've still got the coat, then,\" says the goat-wife.", "\"{N},\" says the goat-wife. She finds a sliver of cheese in her apron, looks at it, and eats it. \"That was nearly yours,\" she says."],
  "the-goatherd": ["The goatherd lifts a hand. It is some time before he puts it down.", "\"{N},\" says the goatherd. He thinks. \"She'd have a goat called that,\" he says."],
  "the-ploughwoman": ["\"You've some of our field on your boots,\" says the ploughwoman. \"Keep it. There's more.\"", "\"{N}!\" says the ploughwoman. \"You'd go second from the right. I've thought about it.\""],
};
/** What one of them says on meeting a nomad they know, once in one of the world's days. */
export const greets = (id: string, nomad: string, friend: boolean, here?: Stood): string | undefined => fits(GREETS[id]?.[friend ? 1 : 0] ?? "", here)?.replace(/\{N\}/g, () => nomad);
