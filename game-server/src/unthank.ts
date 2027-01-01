// THE PEOPLE OF UNTHANK (2026-12-22; new-countries-plan.md, "Unthank"). The first place
// in the world where living people are out in the open and mean nobody harm. Six of them
// have a trade; the rest are smoke, voices and shut doors. And two dogs in the street.
//
// They are not creatures: nothing hunts them, nothing can kill them, and they are in no
// spawn table. Each picks where to go, by the hour, the weather, how the town is off and who
// they like (town-life.ts), and walks there room by room. They tell each other what has
// happened, and fall out, and get used to you (town-talk.ts). On market day most of them are
// on the Green till dusk (north-events.ts), and by a blood moon they are all in.
// Strike one and they are all indoors for a while, and nobody but the keeper has anything
// to do with you for eight hours (`shunned`, kept in the saved events).
//
// The dogs bark at what comes near the town, and say which side it is on.
import type { ZoneDO } from "./zone";
import type { Creature, Session } from "./zone-types";
import type { Exit } from "./world";
import { cap, isNight, isDusk, nameMatches, fullMoonTonight } from "./zone-util";
import { chance, pick, randInt } from "./rng";
import { AGGRESSIVE, BEAST_THIEVES, STARVE_HUNTERS, SMALL_HUNTERS, THIEVES, STARVING_AT, HOLLOW, PRESENCE_ROOM_MS, DAY_CYCLE_MS } from "./zone-data";
import { UNTHANK_ROOMS, HOOKMEN, BRIDGE_HOLDER, BRIDGE_ROOMS, GAZE_HOUNDS, TOLL_POST } from "./north-life";
import { NORTH_GROUND } from "./north-ground";
import { townRat } from "./north-rats";
import * as events from "./events";
import * as bridge from "./bridge";
import * as bridgeHold from "./bridge-hold";
import * as lamps from "./goodleave-lamps";
import * as finale from "./goodleave-won";
import { PART_OF } from "./goodleave-parts";
import { greenLine } from "./north-events";
import * as posters from "./market-posters";
import * as bigHunt from "./big-hunt";
import * as drover from "./drover";
import * as life from "./town-life";
import * as petLife from "./pet-life";
import * as petFriends from "./pet-friends";
import * as smokes from "./smokes";
import * as lateHome from "./late-home";
import * as gab from "./town-talk";
import * as farmWork from "./farm-work";
import { FARMERS, FARMER_IDS, YOUNG_FARMER } from "./farm-folk";
import * as stonework from "./stonework";
import * as steading from "./steading";
import * as town_ from "./town";
import * as acts from "./town-acts";
import * as stirs from "./stirs";
import * as catHunt from "./cat-hunt";
import * as cutter from "./letter-cutter";
import { FARM_ROOMS, HOUSES } from "./works-life";
import { BADGERS } from "./places-life";
import { NEW_FOLK, BAKER, LAMPLIGHTER, BOATWOMAN, CATS, CAT_DOING, CAT_COMES, RAW_FISH, LAMP_COURT, BAKEHOUSE, LAMP_LIT, OVEN_LIT } from "./new-folk";
import type { Cat, CatFrame } from "./new-folk";
import { HUT_ROOMS, OX_WAY } from "./hill-folk";
import { FAR_INDOORS } from "./north-far";
import * as boat from "./boat";
import * as farms from "./farms";
import { PLACES_INDOORS, PLACES_GROUND } from "./north-places";

const SHUN_MS = 8 * 3_600_000;      // two of the world's days
const SHUT_MS = 10 * 60_000;        // how long the street is empty after a blow
const STEP_MS: [number, number] = [12_000, 24_000];
const TALK_WAIT_MS = 8_000;         // you have stood there this long before anybody speaks
const TALK_AGAIN_MS = 6 * 60_000;
const BARK_AGAIN_MS = 6 * 60_000;   // the same animal is not barked at twice in this, nor anything at all out past the town
const BARK_IN_MS = 2 * 60_000;      // ...but one that has come right in is, this long after the last bark at anything
const TALK_MS = 4_000;              // how long each is shown in the picture
const TURN_MS = 8_000;
const LOOK_MS = 3_000;
const BARK_MS = 4_000;
const ALERT_MS = 45_000;            // the dogs sit up this long after a bark
export const ARCH_MS = 8_000;       // the cats are up on their toes this long, and then get on with it
const ARCH_AGAIN_MS = 5 * 60_000;   // ...and take no notice of more barking till this has gone by
const WATCH_ROOMS = 2;              // how far out of the town the dogs hear

export interface Person {
  id: string; name: string; home: string; day: string[]; dry: string;
  /** Where at dusk, if not the alehouse, and at night, if up. Null: gone in. */
  dusk?: string | null; night?: string;
  /** Lives out of the town, and does not come in to market. */
  stays?: true;
  doing: Record<string, string>; look: string; says: string[];
  /** The frame each of `doing` is drawn in. The two say the same thing: change one, change the other. */
  pose: Record<string, string>;
}

export const PEOPLE: Person[] = [
  {
    id: "the-reeve", name: "the reeve", home: "unthank-reeves-house", dry: "unthank-reeves-house",
    day: ["unthank-reeves-house", "the-town-green"],
    doing: {
      "unthank-reeves-house": "at her table, writing one line and then reading it over",
      "the-town-green": "by the notice post, straightening what is pinned there",
      "the-alehouse": "sitting on a chair at the end of the long bench, with a mug she has not touched",
    },
    pose: { "unthank-reeves-house": "write", "the-town-green": "pin-the-notice", "the-alehouse": "sit-with-a-mug" },
    look: "A square, grey woman in a good coat with the elbows patched, a ring of keys at her belt and ink on the side of her hand. She looks at your boots first, to see which way you came, and then at you.",
    says: [
      "\"You came up the road,\" the reeve says. \"Is it over, down there?\" She waits, and then she nods as if you had answered.",
      "\"Everybody who dies here goes in the book,\" the reeve says. \"By name. I don't care who they were.\"",
      "\"The ones at the east end came up from the strip with what they could carry,\" says the reeve. \"There was room. We made room.\"",
      "\"Nobody goes up there,\" the reeve says, and does not look at the hill when she says it.",
      "\"The letters want doing again,\" says the reeve. She thinks. \"No,\" she says. \"They've been done.\"",
    ],
  },
  {
    id: "the-skinner", name: "the skinner", home: "", dry: "the-alehouse",
    day: ["the-skin-yard", "the-skinners-lane"],
    doing: {
      "the-skin-yard": "scraping a hide on its frame, long strokes, all one way",
      "the-town-green": "beside a trestle with the whole of his wire on it, feeling the edge of a pelt, buying",
      "the-skinners-lane": "choosing a knife off the wall, and putting it back, and choosing another",
      "the-alehouse": "sitting by the door with a mug, on the chair people have asked him to sit on",
    },
    pose: { "the-skin-yard": "scrape-the-hide", "the-town-green": "sell-the-wire", "the-skinners-lane": "choose-a-knife", "the-alehouse": "sit-with-a-mug" },
    look: "A long, stooped man in a leather apron gone black, bare-armed, his hands stained brown to the wrist from the pits. He has a way of looking at whatever you are wearing as if working out what it was.",
    says: [
      "\"There's one on the end of my wire,\" says the skinner. \"I had it nine years ago and I still don't know what it is.\"",
      "\"Oak bark and time,\" the skinner says. \"There isn't a third thing.\"",
      "\"There's dogs on the downs nobody owns,\" says the skinner. \"Tall ones. Somebody did, once. You could see that in how they stand.\"",
      "\"Not down my lane, if you've a dog with you,\" says the skinner. He looks round for the dog.",
    ],
  },
  {
    id: "the-bonesetter", name: "the bonesetter", home: "the-bonesetters", dry: "the-bonesetters",
    day: ["the-physic-garden", "the-bonesetters"],
    doing: {
      "the-physic-garden": "on his knees between two beds, pinching off dead heads",
      "the-town-green": "looking down somebody's throat, and three more waiting",
      "the-bonesetters": "wiping down the straps off the long table, one after another",
      "the-alehouse": "sitting in a corner, feeling along somebody's wrist with his thumb while they talk",
    },
    pose: { "the-physic-garden": "kneel-in-the-beds", "the-town-green": "look-down-a-throat", "the-bonesetters": "wipe-the-table", "the-alehouse": "feel-a-wrist" },
    look: "A small, clean man with rolled sleeves and very strong forearms. He watches how you stand, and which side you favour, and has clearly come to a conclusion.",
    says: [
      "\"That'll want seeing to one day,\" the bonesetter says, of nothing you can feel.",
      "\"It grows on the wet ground, the good stuff,\" the bonesetter says. \"And I've two knees like gateposts.\"",
      "\"The straps on my table are for the kicking,\" says the bonesetter. \"Not for the pain. People always think it's for the pain.\"",
      "\"I've a bench in the garden so that I can see who's coming in at the gate before they tell me what's wrong with them,\" the bonesetter says.",
      "\"There's one I've never been asked to look at,\" the bonesetter says. \"Kneeling on wet ground, at her age, with every torch in the town out. I've only ever seen her in the rain.\"",
    ],
  },
  {
    id: "the-alewife", name: "the alewife", home: "the-alehouse", dry: "the-alehouse",
    day: ["the-alehouse", "the-alehouse-yard"],
    doing: {
      "the-alehouse": "at the pot, tasting it, and putting in something else",
      "the-town-green": "ladling out of the pot, which she has had carried over",
      "the-alehouse-yard": "turning the split fish on the south wall",
    },
    pose: { "the-alehouse": "taste-the-pot", "the-town-green": "ladle-it-out", "the-alehouse-yard": "turn-the-fish" },
    look: "A broad, quick woman with her hair tied up in a cloth and a long spoon through her apron string. She has a scald mark on one arm in the shape of a handle. She has already looked to see if you are thin.",
    says: [
      "\"Not that seat,\" says the alewife, before you have looked at it.",
      "\"There's fish in the pot,\" the alewife says. \"And some that isn't fish.\"",
      "\"Those mugs are people's,\" says the alewife. \"Some of them are coming back.\"",
      "\"They want turning,\" the alewife says of the fish. \"You turn them, and then they want turning.\"",
      "\"You're thin,\" says the alewife. \"I say it to everybody. I'm not saying it to be polite.\"",
      "\"There was no toll on the bridge when I was a girl,\" the alewife says. \"You walked over it. That was all you did.\"",
    ],
  },
  {
    id: "the-old-drover", name: "the old drover", home: "the-alehouse", dry: "the-alehouse",
    day: ["the-alehouse-yard", "the-drove-corner"],
    doing: {
      "the-alehouse-yard": "sitting on a stool with his hat tipped over his eyes, asleep or as good as",
      "the-town-green": "sitting on a stool he has brought out, telling a man what is wrong with his sheep",
      "the-drove-corner": "leaning on his stick by the house with the stones round its foot, watching the drove",
      "the-alehouse": "sitting by the fire with a harmonica, turning it over in his hands",
    },
    pose: { "the-alehouse-yard": "sit-hat-down", "the-town-green": "tell-him-wrong", "the-drove-corner": "lean-and-watch", "the-alehouse": "turn-the-harmonica" },
    look: "A very old man in a long coat that has been rained on for sixty years, with a stick worn to the shape of his hand. A harmonica makes a square in his breast pocket. He counts you as you come up, under his breath, and gets to one.",
    says: [
      "\"Two hundred head through this town in a morning,\" says the old drover. \"You couldn't hear yourself swear.\"",
      "\"You keep them slow,\" the old drover says. \"That's the whole of it. Slow gets there fat.\"",
      "\"The bell-wether's got a grave,\" says the old drover. \"My father dug it. Better than some people get.\"",
      "\"They used to come down off the hill and buy,\" the old drover says. \"Good coats on them. Then one year the gates were tied.\"",
      "\"The dogs won't go in the churchyard some nights,\" says the old drover. \"I don't go in after them. I've never lost anything in there I wanted.\"",
    ],
  },
  {
    id: "the-wright", name: "the wright", home: "the-wrights-shop", dry: "the-wrights-shop",
    day: ["the-timber-yard", "the-wrights-shop"],
    doing: {
      "the-town-green": "putting a peg in the leg of a trestle that somebody else put up",
      "the-timber-yard": "walking round the chalked space in the middle, pacing it, and frowning",
      "the-wrights-shop": "with one span of the little bridge in her hand, taking a pin out of it",
      "the-fallen-bridge": "out on the work with a mallet, and does not look round",
      "the-alehouse": "sitting with a bit of board on her knees, drawing on it in spilt ale, and rubbing it out",
    },
    pose: { "the-town-green": "peg-the-trestle", "the-timber-yard": "pace-it-out", "the-wrights-shop": "bend-to-the-model", "the-fallen-bridge": "swing-the-mallet", "the-alehouse": "draw-in-the-ale" },
    look: "A lean woman with sawdust in her eyebrows and a flat pencil behind each ear. Two of her fingers stop at the first joint. She taps things as she passes them and listens to the sound.",
    says: [
      "\"It wasn't the water took it,\" says the wright. \"I want that known.\"",
      "\"I can cut it,\" the wright says. \"I can cut every piece of it in my own yard. Getting it there is what I can't do.\"",
      "\"Ash bends, oak doesn't,\" says the wright. \"Most people are one or the other as well.\"",
      "\"The oldest of my stacks is seven years,\" the wright says. \"You can't hurry it. You can only have started.\"",
    ],
  },
];
/** The two with no frame for turning their back on you: they go on with what they are doing. */
const GOES_ON = new Set(["the-old-drover", "the-wright"]);
// The town, the four farms and the lake: one walk, one door, one long memory for a blow.
let folk: Person[] | undefined;
const everyone = (): Person[] => folk ??= [...PEOPLE, ...FARMERS, ...NEW_FOLK];
/** ...and those of them who are here to be met: some come only when the town has grown, and some go (town.ts). */
const about = (z: ZoneDO): Person[] => everyone().filter((p) => town_.lives(z, p.id));
/** ...and all of them there are, come yet or not, for asking after (whereabouts.ts). */
export const allOfThem = (): readonly Person[] => everyone();
export const personOf = (id: string): Person | undefined => byId().get(id);
export const nameOf = (id: string): string => byId().get(id)?.name ?? "somebody";
/** Whose farm is lost sleeps at the alehouse (steading.ts). */
export const homeOf = (z: ZoneDO, p: Person): string => steading.burnt(z, p.id) ? "the-alehouse" : p.home;
const onFarm = (id: string): boolean => FARMER_IDS.has(id);
// Lazy like everyone(): roster imports are circular during module startup.
let roster: Map<string, Person> | undefined;
const byId = (): ReadonlyMap<string, Person> => roster ??= new Map(everyone().map(p => [p.id, p]));

type DogFrame = "lie-and-watch" | "rest" | "sit" | "walk";
/** `look` is what it is, and `at` what it is doing about you, by the frame it is in. */
export interface Dog { id: string; name: string; day: string; round: [string, string]; night: string; look: string; at: Record<DogFrame, string> }
export const DOGS: Dog[] = [
  { id: "the-grey-dog", name: "the grey dog", day: "the-town-green", round: ["the-west-street", "unthank-gatehouse"], night: "the-west-street",
    look: "A rough grey drove dog, old in the muzzle.", at: {
      "lie-and-watch": "It is lying where it can see whatever comes. It has looked you over and put its head back down. The ears have stayed up.",
      "rest": "It lifts its head out of its sleep, finds you, and puts it down again. The one ear never went down at all.",
      "sit": "It is sitting up with both ears forward, and it is not you it is looking for.",
      "walk": "It goes by at a trot with its head low, gives you one look, and keeps going." } },
  { id: "the-black-dog", name: "the black dog", day: "the-drove-corner", round: ["the-east-street", "the-skin-yard"], night: "the-east-street",
    look: "A black-and-white drove dog with one blue eye.", at: {
      "lie-and-watch": "It gets up, walks once round you, pushes its nose into your hand to see what the hand has been doing, and goes and lies down again.",
      "rest": "It wakes, gets up, pushes its nose into your hand to see what the hand has been doing, and goes back to sleep where it was.",
      "sit": "It is sitting up very straight, with the blue eye on whatever it was it heard.",
      "walk": "It trots past, looks back once to see whether you are coming, and does not wait." } },
];

const BARRED_NIGHT = "The door through to the back has its bar down, and there is a line of light under it.";
const MOON_NIGHT = "The door through to the back has its bar down. There is no light under it, and somebody on the other side is holding very still.";

// ---- where they are -------------------------------------------------------------
// Only the alternating turn, last line, greeting day, quarrel and relative
// speaker order affect future answers. The order outlives the cooldown.
interface Voice { odd: boolean; last: number; day: number; row: number; when: number; sky: number }
interface Town {
  at: Map<string, string | null>; // person or dog -> room; null is gone in
  walkedAt: Map<string, number>; // a friend cannot carry someone a second step on the same beat
  step: Map<string, number>;      // when each next takes a step
  shutUntil: number;
  conversations: Map<string, Map<string, Voice>>;
  away: Map<string, string>; // compact progress for returning players, only while this world is awake
  overflow?: SqlStorage;
  sweepAt: number;
  talkAt: Map<string, number>;    // "pubkey|person" -> when they would speak again
  barked: Map<string, number>;    // creature -> not again until
  barkedAt?: number;              // when they last barked at anything
  nextAt: number;
  acts: Map<string, Act>;         // person or dog, or "id|pubkey" for one wanderer's eyes only -> what they are at this moment, in the picture
  alert: { at: number; until: number; way: string } | null; // the dogs are sitting up after a bark
  arched: number; // when the cats last went up on their toes at it
  catsUp: boolean; // ...and they are still drawn so
  stops: Map<string, { with: string; until: number }>; // two who have met in the street, and stood
  had: Map<string, Set<number>>;  // nomad -> the news they have had from somebody
  metAt: number; // when news last went round
}
/** A frame shown for a moment over the one they are held in. */
interface Act { frame: string; at: number; until: number }
const towns = new WeakMap<ZoneDO, Town>();
function town(z: ZoneDO): Town {
  let t = towns.get(z);
  if (!t) { t = { at: new Map(), walkedAt: new Map(), step: new Map(), shutUntil: 0, conversations: new Map(), away: new Map(), sweepAt: 0, talkAt: new Map(), barked: new Map(), nextAt: 0, acts: new Map(), alert: null, arched: -ARCH_AGAIN_MS, catsUp: false, stops: new Map(), had: new Map(), metAt: 0 }; towns.set(z, t); }
  return t;
}
// Roster order is fixed for the lifetime of this instance. No session,
// player save, or serialized world data owns these records.
type SavedVoice = [index: number, odd: number, last: number, day: number, row: number, when: number, sky?: number];
function conversation(t: Town, pk: string): Map<string, Voice> | undefined {
  const live = t.conversations.get(pk);
  if (live) return live;
  let packed = t.away.get(pk);
  if (packed === undefined && t.overflow) {
    for (const row of t.overflow.exec<{progress: string}>("SELECT progress FROM town_dialogue_cache WHERE speaker = ?", pk)) packed = row.progress;
    if (packed !== undefined) t.overflow.exec("DELETE FROM town_dialogue_cache WHERE speaker = ?", pk);
  }
  if (!packed) return;
  const back = new Map<string, Voice>();
  for (const [i, odd, last, day, row, when, sky] of JSON.parse(packed) as SavedVoice[]) {
    back.set(everyone()[i].id, { odd: !!odd, last, day, row, when, sky: sky ?? -1 });
  }
  t.away.delete(pk);
  t.conversations.set(pk, back);
  return back;
}
function speaking(t: Town, pk: string, id: string, now: number): Voice {
  let people = conversation(t, pk);
  if (!people) t.conversations.set(pk, people = new Map());
  let v = people.get(id);
  if (!v) people.set(id, v = { odd: false, last: -1, day: -1, row: -1, when: 0, sky: -1 });
  v.when = now + TALK_AGAIN_MS;
  return v;
}
// Match the town's 120 familiar faces. Eviction must not reset a player's
// next line or change the speaker selected by bare talk.
const AWAY_LIMIT = 120;
function tidyTalk(z: ZoneDO, t: Town, now: number): void {
  if (now < t.sweepAt) return;
  t.sweepAt = now + 30_000;
  for (const [key, until] of t.talkAt) if (now >= until) t.talkAt.delete(key);
  for (const [pk, people] of t.conversations) {
    if (z.sessions.has(pk)) continue;
    const rows: SavedVoice[] = [];
    for (const [id, v] of people) {
      rows.push([everyone().findIndex(p => p.id === id), +v.odd, v.last, v.day, v.row, v.when, v.sky]);
    }
    t.away.set(pk, JSON.stringify(rows));
    t.conversations.delete(pk);
  }
  if (t.away.size > AWAY_LIMIT) {
    const sql = t.overflow ??= z.openDialogueCache();
    for (const [pk, packed] of t.away) {
      sql.exec("INSERT OR REPLACE INTO town_dialogue_cache (speaker, progress) VALUES (?, ?)", pk, packed);
      t.away.delete(pk);
      if (t.away.size <= AWAY_LIMIT) break;
    }
  }
  if (t.had.size) gab.trimHeard(z, t.had);
}
/** The town is on the map at all (its rooms ship later than its code). */
export function stands(z: ZoneDO): boolean { return !!z.world?.rooms.has("the-town-green"); }

const GREEN = "the-town-green";
/** Market day, and nothing has driven it indoors. */
export function trading(z: ZoneDO, now = Date.now()): boolean {
  return z.events?.get("market")?.phase === "active" && !shut(z, now) && !events.raining(z, GREEN);
}
/** The street is shut after a blow. */
export const shut = (z: ZoneDO, now: number): boolean => now < town(z).shutUntil;

// How things stand with them, looked at every few seconds, and what else town-life.ts asks.
const MOOD_MS = 10_000, SCARED_MS = 8 * 60_000;
const TROUBLE_MS = 20 * 60_000; // the dogs lie on that side of the town this long after
const grounds = new WeakMap<ZoneDO, petLife.PetGround & { at: number; scaredTill: number; troubleTill: number }>();
function ground(z: ZoneDO, now: number): petLife.PetGround {
  let g = grounds.get(z);
  if (!g) grounds.set(z, g = { at: -Infinity, scaredTill: 0, troubleTill: 0, trouble: null, farmSide: "the-named-graves", outside: (r) => outside(z, r), door: (id) => doorOf(z, byId().get(id)!), range: (p) => rangeOf(z, p), ratHomes: () => ratHomes(z), byId: byId(), mood: life.CALM, everyone: everyone(), lives: (id) => town_.lives(z, id), burnt: (id) => steading.burnt(z, id), raining: (r) => events.raining(z, r), snow: (r) => events.snowed(z, r), roofed: (r) => INDOORS.has(r), market: false, blood: false, lampsOut: false });
  if (now - g.at >= MOOD_MS || now < g.at) {
    if (now < g.at) g.scaredTill = g.troubleTill = 0;
    g.at = now;
    const way = stalked(z);
    if (way) {
      g.scaredTill = now + SCARED_MS;
      const side = outside(z, way);
      if (side) { g.trouble = side; g.troubleTill = now + TROUBLE_MS; }
    }
    if (now >= g.troubleTill) g.trouble = null;
    const hurt = [...z.sessions.values()].find((s) => UNTHANK_ROOMS.has(s.roomId) && s.hp > 0 && s.hp < s.maxHp * 0.4 && !s.target && !z.outOfWorld(s) && !shunned(z, s.pubkey, now));
    g.mood = { ...town_.faring(z), danger: now < g.scaredTill, hurt: hurt?.roomId };
  }
  g.market = z.events?.get("market")?.phase === "active";
  g.blood = fullMoonTonight(now) === "blood";
  g.lampsOut = town_.lampsOut(z);
  return g;
}
/** The place itself, or the street outside its door. Null: no part of the town. */
function outside(z: ZoneDO, room: string): string | null {
  if (!INDOORS.has(room)) return UNTHANK_ROOMS.has(room) ? room : null;
  return z.world!.exits.get(room)?.find((e) => UNTHANK_ROOMS.has(e.to_room) && !INDOORS.has(e.to_room))?.to_room ?? null;
}
export const indoors = (room: string): boolean => INDOORS.has(room);
// One pass per set of cat decisions. A birth and death can leave the
// population unchanged, so never carry these homes into another read.
function ratHomes(z: ZoneDO): ReadonlySet<string> {
  const homes = new Set<string>();
  z.creatures.forEach(c => { if (c.hp > 0 && townRat(c)) homes.add(c.home!); });
  return homes;
}
/** Something in the street, or close outside it, that would take one of them: which side it is on. */
function stalked(z: ZoneDO): string | null {
  let near: Map<string, string> | undefined;
  for (const c of z.creatures.values()) {
    if (c.hp <= 0 || !(c.manHunter || HOLLOW.has(c.templateId) || (STARVE_HUNTERS.has(c.templateId) && !SMALL_HUNTERS.has(c.templateId) && (c.hunger ?? 0) >= STARVING_AT))) continue;
    if (UNTHANK_ROOMS.has(c.roomId)) return c.roomId;
    const way = HOLLOW.has(c.templateId) ? undefined : (near ??= watched(z)).get(c.roomId);
    if (way) return way;
  }
  return null;
}
/** Where a person ought to be at this hour, with things as they are (town-life.ts), and what at if it is not
 *  work of their own. Null: gone in. */
function spotOf(z: ZoneDO, p: Person, now: number): life.Spot | null {
  if (now < town(z).shutUntil || !town_.lives(z, p.id)) return null;
  const lost = lateHome.spot(z, p.id); // out on the road, in the fog (late-home.ts)
  if (lost) return lost;
  const lit = smokes.spot(z, p.id, now);
  if (lit) return lit;
  const hill = finale.visits(z, p.id, now); // the day Godleave is won (goodleave-won.ts)
  if (hill) return hill;
  if (p.id === "the-old-drover" && drover.staysUp(z, now)) return { room: p.home }; // he has played, and it is not played back yet
  const out = p.id === "the-wright" && !isNight(now) ? bridge.calls(z) : null; // she has gone out to the bridge (bridge.ts)
  return out ? { room: out } : life.spot(ground(z, now), p, now);
}
/** Where one of them that is out walking just now is making for, or is stood (town-life.ts). Undefined: they are not. */
export function outWalking(z: ZoneDO, id: string, now: number): string | undefined {
  const p = byId().get(id), at = p && whereIs(z, id, now) ? spotOf(z, p, now) : null;
  return at?.who === "stroll" ? at.room : undefined;
}
export const placeOf = (z: ZoneDO, p: Person, now: number): string | null => spotOf(z, p, now)?.room ?? null;
const ROOFED = new Set([...NORTH_GROUND.built!, ...FAR_INDOORS]);
const roofed = (room: string): boolean => ROOFED.has(room);
/** Every room that is the inside of somebody's house: whoever goes in from there goes through to the back. */
const INDOORS = new Set([...ROOFED, ...PLACES_INDOORS]);
// Shared only within a synchronous town pass or a single room read.
// Hunt and friendship overrides always come from the live world.
class PetChoices {
  private group?: petLife.Crowd;
  private watchingAt?: string | null;
  watching(c: Cat): string | undefined {
    if (this.watchingAt === undefined) {
      const at = cutter.room(this.z);
      this.watchingAt = at && !events.raining(this.z, at) && cutter.goes(this.z, this.now) === at ? at : null;
    }
    return this.watchingAt ? cutter.watchedBy(this.z, c.id, this.now, this.watchingAt) : undefined;
  }
  private cats?: petLife.CatSpot[];
  private dogs?: petLife.DogSpot[];
  constructor(private z: ZoneDO, readonly now: number) {}
  cat(c: Cat): petLife.CatSpot {
    this.cats ??= petLife.catSpots(ground(this.z, this.now), CATS, this.now, this.group);
    return this.cats[CATS.indexOf(c)];
  }
  dog(d: Dog): petLife.DogSpot {
    const i = DOGS.indexOf(d);
    if (this.dogs?.[i]) return this.dogs[i];
    const g = ground(this.z, this.now);
    if (!g.trouble) this.group ??= petLife.crowd(g, this.now);
    let choice = petLife.dogSpot(g, d, this.now, this.group);
    const her = cutter.room(this.z); // neither of them will be where the letter-cutter is
    if (choice.room === her) choice = { room: [d.day, d.night, ...d.round].find((r) => r !== her)!, kind: "lie" };
    if (i >= 0) (this.dogs ??= [])[i] = choice;
    return choice;
  }
}
export const catPlace = (z: ZoneDO, c: Cat, now: number): string => new PetChoices(z, now).cat(c).room;
const catWants = (z: ZoneDO, c: Cat, choices: PetChoices): string =>
  catHunt.yardOf(z, c) ?? petFriends.catGoes(z, c) ?? choices.watching(c) ?? choices.cat(c).room;
export const dogPlace = (z: ZoneDO, d: Dog, now: number): string => petFriends.dogGoes(z, d.id) ?? new PetChoices(z, now).dog(d).room;
/** A dog lying in a room with nothing on its mind. */
export function idleDog(z: ZoneDO, room: string, now: number): Dog | undefined {
  if (town(z).alert || ground(z, now).trouble) return;
  const pets = new PetChoices(z, now);
  return dogsIn(z, room, now, pets).find(d => (petFriends.dogGoes(z, d.id) ?? pets.dog(d).room) === room);
}

// The wright's way to the bridge and back: the town, the road, and the bridge itself.
const ISLE = new Set(PLACES_GROUND.island), SHORE = new Set(PLACES_GROUND.lakeside);
const FIELDS = new Set([...UNTHANK_ROOMS, ...OX_WAY, "the-gorse-walk", "the-common-gate", "the-common-turn", "the-barley-side"]); // the way between them, without which she was only ever suddenly there
const HUTS = new Set([...HUT_ROOMS, "the-top-hurdle"]); // where the goatherd blows his horn is just off the green
const TRIP = new Set([...UNTHANK_ROOMS, ...NORTH_GROUND.road, ...BRIDGE_ROOMS]);
/** Between a farm and the town, and for a call on the other end of it. */
const ALL = new Set([...TRIP, ...FARM_ROOMS, ...FIELDS]);
/** ...and up the hill into Godleave, the day it is won. */
const HILL = new Set([...ALL, ...NORTH_GROUND.wall!, "the-worn-ramp", "the-ramp-road", ...PART_OF.keys()]);
/** Everywhere out of doors that one of them might walk to: this far from their own door and no farther, never along the
 *  high road, and on the lake or the goats' hill only what is theirs of it. Worked out once to a world. */
const ROAD = new Set(NORTH_GROUND.road), FAR = 9;
const ranges = new WeakMap<object, Map<string, string[]>>();
function rangeOf(z: ZoneDO, p: Person): readonly string[] {
  const world = z.world!;
  let all = ranges.get(world);
  if (!all) ranges.set(world, all = new Map());
  const had = all.get(p.id);
  if (had) return had;
  const from = p.home || p.day[0]!, by = [ISLE, SHORE, HUTS].find((set) => set.has(from)) ?? ALL;
  const far = new Map<string, number>([[from, 0]]), out: string[] = [];
  for (const [r, n] of far) {
    if (r !== from && !INDOORS.has(r) && !p.day.includes(r)) out.push(r);
    if (n < FAR) for (const e of world.exits.get(r) ?? []) {
      if (!e.key_item && by.has(e.to_room) && !ROAD.has(e.to_room) && !BRIDGE_ROOMS.has(e.to_room) && !far.has(e.to_room) && !(INDOORS.has(e.to_room) && !INDOORS.has(r))) far.set(e.to_room, n + 1);
    }
  }
  if (out.length < 5) out.push(...p.day.filter((r) => !INDOORS.has(r))); // an island is soon walked round
  all.set(p.id, out);
  return out;
}
/** One step of the way from `a` to `b`, by the town's own rooms, or by the road if either end is out on it. */
export function stepToward(z: ZoneDO, a: string, b: string, outside = false): Exit | undefined {
  const world = z.world!, by = [FARM_ROOMS, ISLE, SHORE, UNTHANK_ROOMS, HUTS, FIELDS, TRIP].find((set) => set.has(a) && set.has(b)) ?? (ALL.has(a) && ALL.has(b) ? ALL : HILL);
  const from = new Map<string, Exit | null>([[a, null]]);
  const queue = [a];
  for (const r of queue) {
    if (r === b) break;
    for (const e of world.exits.get(r) ?? []) {
      if (e.key_item || from.has(e.to_room) || !by.has(e.to_room) || (outside && e.to_room !== b && roofed(e.to_room))) continue;
      from.set(e.to_room, r === a ? e : from.get(r)!);
      queue.push(e.to_room);
    }
  }
  return from.get(b) ?? (outside ? stepToward(z, a, b) : undefined);
}
// Whoever has no room of their own in the game lives through a door off this one.
const doorOf = (z: ZoneDO, p: Person): string => homeOf(z, p) || "the-skinners-lane";

const sameWay = (z: ZoneDO, p: Person, at: string, to: string, now: number): boolean => {
  const want = placeOf(z, p, now) ?? doorOf(z, p);
  return want !== at && stepToward(z, at, want)?.to_room === to;
};
/** Two who like each other, both on their way somewhere, stop where they have met. */
const STOP_MS: [number, number] = [35_000, 70_000], STOP_ODDS = 0.6;
function meets(z: ZoneDO, id: string, name: string, room: string, now: number): void {
  const t = town(z), going = (x: string): boolean => t.at.get(x) === room && now >= (t.stops.get(x)?.until ?? 0) && placeOf(z, byId().get(x)!, now) !== room;
  if (INDOORS.has(room) || !going(id)) return;
  const other = everyone().find((p) => p.id !== id && going(p.id) && life.friends(id, p.id));
  const r = life.row(now, (x) => town_.lives(z, x));
  if (!other || (r?.state === "cold" && r.pair.includes(id) && r.pair.includes(other.id)) || !chance(STOP_ODDS)) return;
  const until = now + randInt(...STOP_MS);
  t.stops.set(id, { with: other.id, until });
  t.stops.set(other.id, { with: id, until });
  if (!acts.quiet(z, room, now)) return; // the look of the room says it
  acts.tell(z, room, `${cap(name)} and ${other.name} stop, and stand talking.`, "mutter", "feed");
  acts.broken(z, room, now);
}
/** Something passes between two of them, for whoever is in the room to overhear. */
function overheard(z: ZoneDO, room: string, now: number): boolean {
  const t = town(z), here = peopleIn(z, room, now).filter((p) => now >= (t.acts.get(p.id)?.until ?? 0) && (now < (t.stops.get(p.id)?.until ?? 0) || spotOf(z, p, now)?.room === room));
  const said = gab.between(z, here, bitOf, life.row(now, (id) => town_.lives(z, id)), Math.floor(now / DAY_CYCLE_MS), stood(z, room, now));
  if (!said) return false;
  acts.tell(z, room, said.line, "mutter", "lore");
  for (const p of said.two) show(z, p.id, "talk", TALK_MS, now);
  return true;
}
const bitOf = (id: string): number => 2 ** Math.max(0, everyone().findIndex((p) => p.id === id)); // new people go on the end of the list
const MEET_MS = 20_000;
/** What one knows the others have from them, if they are in a room together. */
function newsRound(z: ZoneDO, now: number): void {
  const t = town(z);
  if (now - t.metAt < MEET_MS && now >= t.metAt) return;
  t.metAt = now;
  const rooms = new Map<string, string[]>();
  for (const p of everyone()) { const at = t.at.get(p.id); if (at) { const l = rooms.get(at); if (l) l.push(p.id); else rooms.set(at, [p.id]); } }
  gab.spread(z, rooms, bitOf);
}
/** A nomad has killed something at the edge of the town that the town was afraid of. */
export function felled(z: ZoneDO, c: Creature, killer: Session): void {
  if (!stands(z) || !(c.manHunter || HOLLOW.has(c.templateId) || HOOKMEN.includes(c.templateId) || (STARVE_HUNTERS.has(c.templateId) && !SMALL_HUNTERS.has(c.templateId) && (!BADGERS.includes(c.templateId) || (c.hunger ?? 0) >= STARVING_AT)))) return; // a badger minding its own business frightened nobody
  if (!UNTHANK_ROOMS.has(c.roomId) && !watched(z).has(c.roomId)) return;
  const name = z.world!.mobTemplates.get(c.templateId)?.name;
  if (name) gab.hear(z, "beast", killer.name, name, c.roomId);
}

function walk(z: ZoneDO, id: string, name: string, want: string | null, door: string, now: number, heels = false): void {
  const t = town(z);
  const at = t.at.get(id);
  if (at === undefined) { t.at.set(id, want); return; } // the first look at the town: they are where they are
  if (at === want) return;
  const leavingHer = !!at && DOG_IDS.has(id) && at === cutter.room(z);
  if (!leavingHer && ((!heels && now < (t.step.get(id) ?? 0)) || now < (t.stops.get(id)?.until ?? 0))) return;
  if (t.catsUp && CAT_IDS.has(id)) return; // nor does a cat go anywhere with its back up
  if (!leavingHer && t.alert && DOG_IDS.has(id)) return; // a dog that has heard something stays where it is
  t.step.set(id, now + randInt(...STEP_MS));
  const Name = cap(name), man = byId().has(id);
  // without a light it is a step, and nobody in particular
  const Who = man ? "Somebody" : DOG_IDS.has(id) ? "Something on four feet" : "Something small and quiet";
  const go = (room: string, seen: string, heard: string, cls?: string): void => z.roomFeed(room, (s) => z.litFor(s) ? seen : heard, undefined, false, cls);
  // Under a roof you are in their house already, and it is a door at the back of it (2026-12-28).
  if (at === null) {
    if (DOG_IDS.has(id) && door === cutter.room(z)) return;
    t.at.set(id, door);
    if (man) t.walkedAt.set(id, now);
    if (INDOORS.has(door)) go(door, `A door opens at the back, and ${name} comes through.`, "A door opens at the back, and somebody comes through.", "feed sfx-latch");
    else go(door, `A bar is lifted, and ${name} comes out.`, "A bar is lifted, and somebody comes out.", "feed sfx-latch");
    return z.refreshRoomCtx(door);
  }
  const goal = want ?? door;
  if (at === goal) { // home, and in
    t.at.set(id, null);
    if (INDOORS.has(at)) go(at, `${Name} goes through to the back, and the door shuts.`, "Somebody goes through to the back, and a door shuts.", "feed sfx-latch");
    else go(at, `${Name} goes in. The door shuts, and the bar drops behind it.`, "Somebody goes in. A door shuts, and the bar drops behind it.", "feed sfx-latch");
    return z.refreshRoomCtx(at);
  }
  const e = stepToward(z, at, goal, CAT_IDS.has(id) || DOG_IDS.has(id)); // a cat or a dog goes round by the lane, not in at the alehouse and out at the back
  if (!e) { t.at.set(id, want); return; }
  if (DOG_IDS.has(id) && e.to_room === cutter.room(z)) return; // not past her
  // ...and with them anybody they like who is going the same way: up from the table together, and off home
  const along = man ? everyone().find((p) => p.id !== id && t.at.get(p.id) === at && t.walkedAt.get(p.id) !== now && life.friends(id, p.id) && now >= (t.stops.get(p.id)?.until ?? 0) && sameWay(z, p, at, e.to_room, now)) : undefined;
  for (const one of along ? [id, along.id] : [id]) { t.at.set(one, e.to_room); t.step.set(one, t.step.get(id)!); if (man) t.walkedAt.set(one, now); }
  if (along) {
    go(at, `${Name} and ${along.name} go ${e.dir} together.`, `Two people go ${e.dir}, talking low.`, "feed sfx-paces");
    go(e.to_room, `${Name} and ${along.name} come along, talking.`, "Two people come along, talking low.");
  } else {
    go(at, `${Name} goes ${e.dir}.`, `${Who} goes ${e.dir}.`, man ? "feed sfx-paces" : "feed sfx-pads");
    go(e.to_room, `${Name} comes along.`, `${Who} comes along.`);
  }
  if (e.to_room === want) acts.begins(z, want, id);
  if (man) meets(z, id, name, e.to_room, now);
  z.refreshRoomCtx(at);
  z.refreshRoomCtx(e.to_room);
}

export function tick(z: ZoneDO, now: number): void {
  if (!stands(z)) return;
  const t = town(z);
  if (now < t.nextAt) return;
  t.nextAt = now + 2_000;
  if (z.activity) z.activity.townBeats++;
  tidyTalk(z, t, now);
  bridge.tick(z, now); // the river, and whether the wright goes out
  for (const [key, act] of t.acts) if (now >= act.until) t.acts.delete(key);
  if (t.catsUp && now >= t.arched + ARCH_MS) { t.catsUp = false; catsChanged(z, now); } // drawn over it, too: they stayed arched on the screen (2026-12-25)
  if (t.alert && now >= t.alert.until) { // nothing came of it: down again
    t.alert = null;
    dogsChanged(z, now);
  }
  for (const [id, s] of t.stops) if (now >= s.until) { t.stops.delete(id); const at = t.at.get(id); if (at) z.refreshRoomCtx(at); }
  newsRound(z, now);
  smokes.tick(z, now);
  for (const p of everyone()) if (town_.lives(z, p.id)) walk(z, p.id, p.name, placeOf(z, p, now), doorOf(z, p), now); else t.at.delete(p.id);
  town_.tick(z);
  cutter.tick(z, now); // the one who does the letters
  petFriends.tick(z, now);
  let pets = new PetChoices(z, now);
  for (const d of DOGS) {
    const following = petFriends.dogGoes(z, d.id);
    walk(z, d.id, d.name, following ?? pets.dog(d).room, d.day, now, !!following);
  }
  for (const c of CATS) if (z.world!.rooms.has(c.day)) {
    const spot = pets.cat(c);
    // Only an existing hunt can jump. Discard the batch after that hunt
    // even if a replacement rat has already restored the old head count.
    if (!t.catsUp) {
      const hunting = catHunt.yardOf(z, c);
      catHunt.tick(z, c, t.at.get(c.id) ?? null, spot.kind === "hunt" && !petFriends.catGoes(z, c) && !pets.watching(c) ? spot.room : null, now, (frame, ms) => show(z, c.id, frame, ms, now));
      if (hunting) pets = new PetChoices(z, now);
    }
    walk(z, c.id, c.name, catWants(z, c, pets), c.day, now);
  }
  fishy(z, now);
  drover.tick(z, now); // his tune, at dusk
  talk(z, now);
  bark(z, now);
  acts.tick(z, now, theirs(z), (room) => atIt(z, room, now), (room) => overheard(z, room, now));
  redraw(z, now, stir(z, now));
}
/** What each of them is drawn at in a room, before anything of the moment. */
const framesIn = (z: ZoneDO, room: string, now: number, pets = new PetChoices(z, now)): [string, string][] => [
  ...peopleIn(z, room, now).map((p): [string, string] => { const { frame } = personDoing(z, p, room, now); return [p.id, frame + (frame === "idle" && smokes.smoking(z, p.id, now) ? "~smoke" : "")]; }),
  ...dogsIn(z, room, now, pets).map((d): [string, string] => [d.id, dogDoing(z, d, room, now, pets).frame]),
  ...catsIn(z, room, now, pets).map((c): [string, string] => { const f = catDoing(z, c, room, now, pets); return [c.id, catUp(z, c, f, room, now) ? "wait" : f]; })];
const lastFrames = new WeakMap<ZoneDO, Map<string, Map<string, string>>>();
/** One who takes up something else without going anywhere is drawn at it then and there (2026-12-28). Comings and goings send their own picture. */
function redraw(z: ZoneDO, now: number, moved: ReadonlySet<string>): void {
  const pets = new PetChoices(z, now);
  const was = lastFrames.get(z), is = new Map<string, Map<string, string>>(), ours = theirs(z);
  for (const s of z.sessions.values()) {
    if (is.has(s.roomId) || !ours.has(s.roomId) || z.outOfWorld(s)) continue;
    const frames = new Map(framesIn(z, s.roomId, now, pets)), before = was?.get(s.roomId);
    is.set(s.roomId, frames);
    if (moved.has(s.roomId) || (before && [...frames].some(([id, f]) => (before.get(id) ?? f) !== f))) z.refreshRoomCtx(s.roomId);
  }
  lastFrames.set(z, is);
}

/** Where one of them is now. Asked before the first beat after a restart, it is where the
 *  hour puts them, so the town is never empty for a moment to somebody standing in it. */
export function whereIs(z: ZoneDO, id: string, now = Date.now()): string | null {
  return location(z, id, now);
}
function location(z: ZoneDO, id: string, now: number, pets?: PetChoices): string | null {
  if (!town_.lives(z, id)) return null;
  const at = town(z).at.get(id);
  if (at !== undefined) return at;
  const p = byId().get(id);
  if (p) return placeOf(z, p, now);
  const cat = CATS.find((c) => c.id === id);
  pets ??= new PetChoices(z, now);
  if (cat) return pets.cat(cat).room;
  return petFriends.dogGoes(z, id) ?? pets.dog(DOGS.find((d) => d.id === id)!).room;
}
const peopleIn = (z: ZoneDO, room: string, now = Date.now()): Person[] => everyone().filter((p) => whereIs(z, p.id, now) === room);
/** Who of them is in a room, by id. */
export const idsAt = (z: ZoneDO, room: string, now = Date.now()): string[] => stands(z) ? peopleIn(z, room, now).map((p) => p.id) : [];
const dogsIn = (z: ZoneDO, room: string, now = Date.now(), pets = new PetChoices(z, now)): Dog[] => DOGS.filter((d) => location(z, d.id, now, pets) === room);

const catsIn = (z: ZoneDO, room: string, now = Date.now(), pets = new PetChoices(z, now)): Cat[] => CATS.filter((c) => location(z, c.id, now, pets) === room);
/** The name of a dog that is in a room. */
export const dogNameAt = (z: ZoneDO, room: string, now: number): string | undefined => { const d = dogsIn(z, room, now)[0]; return d && cap(d.name); };
/** The one iron lamp, from when it is lit at dusk until the light comes. Nobody goes up the ladder for a blood moon. */
export function lampLit(z: ZoneDO, room: string, now = Date.now()): boolean {
  if (room !== LAMP_COURT || !stands(z) || town_.lampsOut(z)) return false;
  return isNight(now) ? fullMoonTonight(now) !== "blood" : isDusk(now) && whereIs(z, LAMPLIGHTER, now) === LAMP_COURT;
}
/** ...and the baker's oven, while she is at it. */
export const lit = (z: ZoneDO, room: string, now = Date.now()): boolean => lampLit(z, room, now) || (room === BAKEHOUSE && stands(z) && whereIs(z, BAKER, now) === BAKEHOUSE);
/** A cat beside somebody with a raw fish on them. */
function fishy(z: ZoneDO, now: number): void {
  const t = town(z);
  for (const s of z.sessions.values()) {
    if (!UNTHANK_ROOMS.has(s.roomId) || s.hp <= 0 || s.target || !z.reachable(s) || z.outOfWorld(s) || now - (s.movedAt ?? 0) < TALK_WAIT_MS / 2) continue;
    const key = s.pubkey + "|cats", cat = now < (t.talkAt.get(key) ?? 0) ? undefined : catsIn(z, s.roomId, now).filter((c) => !catHunt.yardOf(z, c)).sort((a, b) => Number(petFriends.knows(z, b, s.pubkey)) - Number(petFriends.knows(z, a, s.pubkey)))[0]; // one after a rat has no time for it, and one you have fed is there before the others
    if (!cat || !z.litFor(s) || !s.items?.some((c) => RAW_FISH.has(c.itemId))) continue;
    t.talkAt.set(key, now + TALK_AGAIN_MS);
    z.send(s, pick(CAT_COMES).replace("{C}", cap(cat.name)));
  }
}
/** `touch the cat`. True when it was one of theirs you meant. */
export function pats(z: ZoneDO, s: Session, arg: string): boolean {
  const who = named(z, s.roomId, arg.trim());
  if (!who || byId().has(who.id)) return false;
  if ("pat" in who) z.send(s, who.pat);
  else z.send(s, who.id === "the-black-dog" ? "The black dog has its nose in your hand before you have finished holding it out." : "The grey dog lets you. It goes on watching over the top of your arm.");
  return true;
}

/** Said to one nomad, and heard by whoever else is standing there (2026-12-30). In the dark they get what is said
 *  aloud, and no more of what goes with it than that it was somebody. */
export function saysTo(z: ZoneDO, s: Session, line: string, to: (o: Session) => boolean = () => true): void {
  z.send(s, line, "lore sfx-mutter");
  z.roomFeed(s.roomId, (o) => (z.litFor(o) || line.startsWith("\"")) && to(o) ? `To ${s.name}: ${line}` : `Somebody says a word to ${s.name}, too low to catch.`, s.pubkey, false, "lore sfx-mutter");
}
/** ...and has not to be told it again: what one of them says to you is the next thing after what you overheard.
 *  `had` is the news that `s` had before this was said. The room is let alone after it, for all of them. */
function overhears(z: ZoneDO, s: Session, p: Person, line: string, had: ReadonlySet<number>, now: number): void {
  const t = town(z), v = speaking(t, s.pubkey, p.id, now), at = p.says.indexOf(line), sky = gab.isSky(p.id, line);
  const fresh = [...(t.had.get(s.pubkey) ?? [])].filter((n) => !had.has(n));
  for (const o of z.sessions.values()) {
    if (o === s || o.roomId !== s.roomId || o.hp <= 0 || !z.reachable(o) || z.outOfWorld(o)) continue;
    t.talkAt.set(`${o.pubkey}|in|${s.roomId}`, now + PRESENCE_ROOM_MS);
    const when = conversation(t, o.pubkey)?.get(p.id)?.when ?? 0, ov = speaking(t, o.pubkey, p.id, now);
    ov.when = when; // they have not been spoken to
    ov.odd = v.odd; // how matters stand, or something of their own: turn about, for all who are here
    if (at >= 0) ov.last = at;
    if (sky) ov.sky = v.sky;
    if (fresh.length && !line.includes(o.name)) { // what is said of them they will want said to them
      let mine = t.had.get(o.pubkey);
      if (!mine) t.had.set(o.pubkey, mine = new Set());
      for (const n of fresh) mine.add(n);
    }
  }
}
const heardBy = (z: ZoneDO, s: Session): Set<number> => new Set(town(z).had.get(s.pubkey));

function talk(z: ZoneDO, now: number): void {
  const t = town(z);
  for (const s of z.sessions.values()) {
    if (s.hp <= 0 || s.target || !z.reachable(s) || z.outOfWorld(s)) continue;
    if (now - (s.movedAt ?? 0) < TALK_WAIT_MS) continue;
    if (now < (t.talkAt.get(`${s.pubkey}|in|${s.roomId}`) ?? 0) || (now - (s.movedAt ?? 0) >= PRESENCE_ROOM_MS && !acts.quiet(z, s.roomId, now))) continue; // one of them at a time, and not on the heels of the last
    const here = peopleIn(z, s.roomId);
    if (!here.length) continue;
    if (shunned(z, s.pubkey, now)) {
      const key = s.pubkey + "|";
      if (now < (t.talkAt.get(key) ?? 0)) continue;
      t.talkAt.set(key, now + TALK_AGAIN_MS);
      const who = here.find((p) => !GOES_ON.has(p.id));
      z.send(s, who ? `${cap(who.name)} sees who it is, and turns their back on you.` : `${cap(here[0].name)} sees who it is, and goes on as if nobody had come.`);
      if (who) turnAway(z, who.id, s, now);
      continue;
    }
    for (const p of here) {
      if (now < (t.acts.get(p.id)?.until ?? 0)) continue; // busy with something the whole room is watching
      const key = s.pubkey + "|" + p.id;
      if (now < (t.talkAt.get(key) ?? 0)) continue;
      t.talkAt.set(key, now + TALK_AGAIN_MS);
      t.talkAt.set(`${s.pubkey}|in|${s.roomId}`, now + PRESENCE_ROOM_MS);
      acts.broken(z, s.roomId, now);
      const had = heardBy(z, s), line = says(z, s, p, now);
      saysTo(z, s, line);
      overhears(z, s, p, line, had, now);
      speak(z, p.id, s, now);
      break; // one of them at a time
    }
  }
}

/** The next thing one of them has to say to this one: every other time it is about how matters stand, when there
 *  is something to say of that. */
function says(z: ZoneDO, s: Session, p: Person, now: number): string {
  const lost = lateHome.says(z, p.id, s.roomId);
  if (lost) return lost;
  const won = finale.says(z, s, p.id);
  if (won) { gab.met(z, s.pubkey, now); return won; }
  const t = town(z), v = speaking(t, s.pubkey, p.id, now), odd = v.odd, here = stood(z, s.roomId, now), lately = newsHere(z, p.id, here, now), all = sayings(z, p, here);
  v.odd = !odd;
  const known = gab.familiar(z, s.pubkey), friend = town_.gaveLately(z, s.pubkey), day = Math.floor(now / DAY_CYCLE_MS); // as they stood before today
  gab.met(z, s.pubkey, now);
  const smoke = smokes.greets(z, s, p.id);
  if ((known || friend || smoke) && v.day !== day) { // a word first for somebody they know, once in a day
    v.day = day;
    const hello = smoke && (!(known || friend) || day % 2) ? smoke : gab.greets(p.id, s.name, friend, here);
    if (hello) return hello;
  }
  const sky = gab.ofSky(p.id, here.sky), told = day * 4 + gab.SKIES.indexOf(here.sky ?? ""); // a word about the weather there is, the once in a day of it
  if (sky && v.sky !== told && chance(0.5)) { v.sky = told; return sky; }
  if (odd) { // ...then, turn about, what they have heard, what they think of whoever they have fallen out with, and how things are
    let had = t.had.get(s.pubkey);
    if (!had) t.had.set(s.pubkey, had = new Set());
    const heard = gab.gossip(z, p.name, bitOf(p.id), had, s.name, s.roomId);
    if (heard) return heard;
    const r = life.row(now, (id) => town_.lives(z, id));
    if (r?.state === "cold" && r.pair.includes(p.id) && v.row !== r.nth) { v.row = r.nth; return gab.ROWS[r.nth]!.of[r.pair.indexOf(p.id)]!; }
  }
  if (lately && (!odd || (p.id === "the-wright" && !UNTHANK_ROOMS.has(s.roomId)))) return lately;
  return nextOf(v, p, all);
}
/** The next of theirs after the last one you had, of those that go here: what goes changes with the room. */
function nextOf(v: Voice, p: Person, all: string[]): string {
  const from = v.last + 1, next = all.find((x) => p.says.indexOf(x) >= from) ?? all[0]!;
  v.last = p.says.indexOf(next);
  return next;
}
/** Over a cigarette (smokes.ts): the last thing he heard that you have not, or how things are, or whatever he has to say. */
export function passesOn(z: ZoneDO, s: Session, id: string, now: number): void {
  const t = town(z), p = byId().get(id)!, v = speaking(t, s.pubkey, id, now), here = stood(z, s.roomId, now);
  const before = heardBy(z, s);
  let had = t.had.get(s.pubkey);
  if (!had) t.had.set(s.pubkey, had = new Set());
  const line = gab.gossip(z, p.name, bitOf(id), had, s.name, s.roomId) ?? newsHere(z, id, here, now) ?? nextOf(v, p, sayings(z, p, here));
  saysTo(z, s, line);
  overhears(z, s, p, line, before, now);
  t.talkAt.set(s.pubkey + "|" + id, now + TALK_AGAIN_MS);
  acts.broken(z, s.roomId, now);
  speak(z, id, s, now);
}
/** In the middle of something the whole room is watching, or of `frame` in particular. */
export const busy = (z: ZoneDO, id: string, now: number, frame?: string): boolean => { const a = town(z).acts.get(id); return !!a && now < a.until && (!frame || a.frame === frame); };
/** Where they were going, and not on the way. */
export const settled = (z: ZoneDO, id: string, now: number): boolean => placeOf(z, byId().get(id)!, now) === whereIs(z, id, now) && now >= (town(z).stops.get(id)?.until ?? 0);
export const notSpeaking = (z: ZoneDO, a: string, b: string, now: number): boolean => { const r = life.row(now, (id) => town_.lives(z, id)); return r?.state === "cold" && r.pair.includes(a) && r.pair.includes(b); };
/** `talk`: the one of them here who was meant. With no name, whoever has gone longest without speaking to this one. */
export function meant(z: ZoneDO, s: Session, name: string, now = Date.now()): string | undefined {
  if (!stands(z)) return undefined;
  const here = peopleIn(z, s.roomId, now);
  const parts = (x: string): string[] => x.toLowerCase().split(/[\s-]+/).filter((w) => w && w !== "the");
  // from the front of a word of the name only: "her" is not the goatherd
  if (name) return name.length > 2 ? here.find((p) => parts(name).every((w) => parts(p.name).some((n) => n.startsWith(w))))?.id : undefined;
  if (here.length < 2) return here[0]?.id;
  const people = conversation(town(z), s.pubkey);
  return here.sort((a, b) => (people?.get(a.id)?.when ?? 0) - (people?.get(b.id)?.when ?? 0))[0]?.id;
}
/** ...and what they say back, there and then. */
export function answers(z: ZoneDO, s: Session, id: string, now = Date.now()): string {
  const t = town(z), p = byId().get(id)!, had = heardBy(z, s), line = says(z, s, p, now);
  t.talkAt.set(s.pubkey + "|" + id, now + TALK_AGAIN_MS); // and does not start again of their own accord on the heels of it
  t.talkAt.set(`${s.pubkey}|in|${s.roomId}`, now + PRESENCE_ROOM_MS);
  acts.broken(z, s.roomId, now); // the street does not talk over it
  saysTo(z, s, line);
  overhears(z, s, p, line, had, now);
  return line;
}

/** An answer to something they were asked (whereabouts.ts): said, seen to be said, and nobody starts up again on the heels of it. */
export function tells(z: ZoneDO, s: Session, id: string, line: string, now = Date.now()): void {
  const t = town(z);
  t.talkAt.set(s.pubkey + "|" + id, now + TALK_AGAIN_MS);
  for (const o of z.sessions.values()) if (o.roomId === s.roomId) t.talkAt.set(`${o.pubkey}|in|${s.roomId}`, now + PRESENCE_ROOM_MS);
  acts.broken(z, s.roomId, now);
  saysTo(z, s, line);
  speak(z, id, s, now);
}

/** Where something is said, for what may be said there (town-talk.PLACED). */
export const stood = (z: ZoneDO, room: string, now: number): gab.Stood => ({ room, under: INDOORS.has(room) || PART_OF.has(room), market: trading(z, now), sky: skyOver(z, room) });
/** The weather out of doors where this is, as the ground has it now: from inside, whatever is outside the door. */
function skyOver(z: ZoneDO, room: string): gab.Sky {
  if (PART_OF.has(room)) return ""; // the streets of Godleave are roofed
  const out = INDOORS.has(room) ? z.world!.exits.get(room)?.find((e) => !INDOORS.has(e.to_room))?.to_room : room;
  return out ? events.weatherNow(z, out) : "";
}
/** What they have to say here, without what is not so any more: a wall that is up does not want mending. */
export const sayings = (z: ZoneDO, p: { id: string; says: string[] }, here: gab.Stood): string[] => p.says.filter((x) => gab.fits(x, here) && !(p.id === YOUNG_FARMER && x.includes("mend that wall") && !stonework.gapsLeft(z)));
const newsHere = (z: ZoneDO, id: string, here: gab.Stood, now: number): string | null => { const x = news(z, id, now); return x && gab.fits(x, here); };
const COUNT = ["none", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
/** What one of them has to say that is only true now. */
export function news(z: ZoneDO, id: string, now = Date.now()): string | null {
  if (id === "the-wright") return bridge.calls(z) ? bridge.says(z, now) : town_.news(z, id) ?? bridge.says(z, now);
  if (onFarm(id)) return farmWork.news(z, id, now);
  if (id === BOATWOMAN) return boat.news(z);
  if (id === BAKER && farms.ricks(z).left < farms.RICKS) return "\"They've burnt a rick at the farms,\" says the baker. \"That's bread, that was. It'll be a smaller loaf, and the same thumb.\"";
  if (id === "the-reeve") {
    if (z.events.get("tollwalk")?.phase === "active") return "\"He's on the road,\" the reeve says. \"The one from the bridge. There'll be something left out on the bench for him, and I shall have to write down what it was.\"";
    const hunt = bigHunt.news(z) ?? bridgeHold.reeveSays(z);
    if (hunt) return hunt;
    const lost = steading.reeveSays(z) ?? town_.news(z, id);
    if (lost) return lost;
    const hill = lamps.reeveSays(z);
    if (hill && lamps.pressing(z)) return hill;
    if (z.events.get("townwakes")?.phase === "active") return "The reeve has her back to the hill. \"I don't hear it,\" she says. \"Nor do you.\""; // indoors: town-talk.PLACED
    if (hill && chance(0.5)) return hill; // not all she ever says, for as long as there is a lamp lit
    let n = 0;
    for (const c of z.creatures.values()) if (c.hp > 0 && GAZE_HOUNDS.includes(c.templateId)) n++;
    return n ? `"${cap(COUNT[n] ?? String(n))} of those hounds out on the downs that I know of," says the reeve. "I have it written down."` : `"No hounds on the downs at all this week," says the reeve. "I've written that down too. I don't know that I like it."`;
  }
  if (id === "the-alewife") {
    const pool = z.fishStock?.get("the-drove-pool");
    const short = town_.news(z, id);
    if (short) return short;
    return pool && pool.left <= 0 && now < pool.at && pool.by ? `"${pool.by}'s had every fish out of the Drove Pool," says the alewife. "Every one. There'll be nothing in it till it's had a rest."` : null;
  }
  return town_.news(z, id);
}

// ---- the dogs -------------------------------------------------------------------
/** What a dog barks at: whatever would go for a person. */
export function barksAt(c: Creature): boolean {
  if (c.hp <= 0 || c.hidden || c.asleep || c.aloft !== undefined) return false;
  if (bridgeHold.sideOf(c) !== "his") return false; // the town's own men, and a nomad's, who let its people by
  return HOOKMEN.includes(c.templateId) || c.templateId === BRIDGE_HOLDER || AGGRESSIVE.has(c.templateId) || THIEVES.has(c.templateId) || HOLLOW.has(c.templateId) || !!c.manHunter
    || (STARVE_HUNTERS.has(c.templateId) && ((c.hunger ?? 0) >= STARVING_AT || !!c.gaze || !!c.target));
}
// The rooms within earshot, and the way in each is nearest to.
const watchBy = new WeakMap<object, Map<string, string>>();
function watched(z: ZoneDO): Map<string, string> {
  const world = z.world!;
  let m = watchBy.get(world);
  if (!m) {
    m = new Map();
    let edge = [...UNTHANK_ROOMS].filter((r) => world.rooms.has(r)).map((r): [string, string] => [r, r]);
    for (let d = 0; d < WATCH_ROOMS; d++) {
      const next: [string, string][] = [];
      for (const [r, way] of edge) for (const e of world.exits.get(r) ?? []) {
        if (UNTHANK_ROOMS.has(e.to_room) || m.has(e.to_room) || z.regionOf(e.to_room) !== "north") continue;
        m.set(e.to_room, way);
        next.push([e.to_room, way]);
      }
      edge = next;
    }
    watchBy.set(world, m);
  }
  return m;
}
const placeName = (z: ZoneDO, room: string): string => (z.world!.rooms.get(room)?.name ?? "").replace(/^The /, "the ");
/** Whoever is beside a dog sees it change: once a room, though both are in it. */
function dogsChanged(z: ZoneDO, now: number): void {
  for (const room of new Set(DOGS.map((d) => whereIs(z, d.id, now)))) if (room) z.refreshRoomCtx(room);
}
const DOG_IDS = new Set(DOGS.map((d) => d.id)), CAT_IDS = new Set(CATS.map((c) => c.id));
function catsChanged(z: ZoneDO, now: number): void {
  for (const room of new Set(CATS.map((c) => whereIs(z, c.id, now)))) if (room) z.refreshRoomCtx(room);
}
function bark(z: ZoneDO, now: number): void {
  const t = town(z);
  // nobody in the town to hear them: nothing to work out
  const ears = new Set([...z.sessions.values()].filter((s) => UNTHANK_ROOMS.has(s.roomId) && s.hp > 0).map((s) => s.roomId));
  if (!ears.size) return;
  for (const [id, until] of t.barked) if (until <= now) t.barked.delete(id);
  const since = now - (t.barkedAt ?? -Infinity);
  if (since < BARK_IN_MS) return;
  const near = watched(z);
  for (const c of z.creatures.values()) {
    const inside = UNTHANK_ROOMS.has(c.roomId);
    const way = inside ? c.roomId : near.get(c.roomId);
    if (!way || (!inside && since < BARK_AGAIN_MS) || t.barked.has(c.id) || !barksAt(c)) continue;
    t.barked.set(c.id, now + BARK_AGAIN_MS);
    t.barkedAt = now;
    const where = placeName(z, way);
    for (const room of ears) {
      const dog = dogsIn(z, room)[0];
      const theDogs = inside ? `Both dogs are barking, hard and close, over by ${where}.` : `The dogs start up, barking at something out past ${where}.`;
      const seen = !dog ? theDogs : inside
        ? `${cap(dog.name)} is up with every hair on end, barking ${way === room ? "at something close by" : `toward ${where}`}.`
        : `${cap(dog.name)} is on its feet, barking at something out past ${where}.`;
      const heard = dog ? "A dog is barking, close by, and does not stop." : theDogs; // no light to see which
      z.roomFeed(room, (s) => z.litFor(s) ? seen : heard, undefined, false, dog ? "feed sfx-bark" : undefined, undefined, undefined, dog ? undefined : "dogs");
      acts.broken(z, room, now);
    }
    t.alert = { at: now, until: now + ALERT_MS, way };
    for (const d of DOGS) t.acts.set(d.id, { frame: "bark", at: now, until: now + BARK_MS });
    dogsChanged(z, now);
    if (now - t.arched >= ARCH_AGAIN_MS) { t.arched = now; t.catsUp = true; catsChanged(z, now); for (const c of CATS) { const at = whereIs(z, c.id, now); if (at) acts.tell(z, at, `${cap(c.name)} is ${catWords(c, "arch")}.`, "spit", "feed"); } }
    return; // one alarm at a time
  }
}

// ---- in the picture (chips.sendCtx sends it, poseAt in public.ts draws it) --------------
/** Show one of them doing something for a moment: to one wanderer, or to the whole room. */
export function show(z: ZoneDO, id: string, frame: string, ms: number, now = Date.now(), to?: Session): void {
  town(z).acts.set(to ? id + "|" + to.pubkey : id, { frame, at: now, until: now + ms });
  const at = whereIs(z, id, now);
  if (to) z.sendCtx(to);
  else if (at) z.refreshRoomCtx(at);
}
export const speak = (z: ZoneDO, id: string, to: Session, now = Date.now()): void => show(z, id, "talk", TALK_MS, now, to);
export const turnAway = (z: ZoneDO, id: string, to: Session, now = Date.now()): void => { if (!GOES_ON.has(id)) show(z, id, "turn-the-back", TURN_MS, now, to); };
/** A look at one of them. A dog lying down does something about it. */
export function look(z: ZoneDO, s: Session, who: Person | Dog | Cat, now = Date.now()): string {
  if ("pat" in who) {
    const pets = new PetChoices(z, now);
    const frame = catDoing(z, who, s.roomId, now, pets);
    if (catUp(z, who, frame, s.roomId, now)) return `${who.look} ${who.id === "the-ginger-cat" ? "He" : "She"} is sitting up, having a look about.`;
    return `${who.look} ${(frame !== "arch" && catHunt.doing(z, who, s.roomId)?.look) || (frame === "wait" && catWaits(z, who, s.roomId, now, pets)?.look) || who.at[frame]}`;
  }
  if (!("at" in who)) return who.look;
  const { frame, look: at } = dogDoing(z, who, s.roomId, now, new PetChoices(z, now));
  if (!at && (frame === "lie-and-watch" || frame === "rest")) show(z, who.id, who.id === "the-black-dog" ? "nose-the-hand" : "look-up", LOOK_MS, now, s);
  return `${who.look} ${at ?? who.at[frame]}`;
}
/** What a person is at, in words and in the picture. The work of a place is only for whoever
 *  is there to do it: one on the way through is seen to be on the way through. */
function personDoing(z: ZoneDO, p: Person, room: string, now: number): { frame: string; words: string } {
  const as = personAt(z, p, room, now);
  return as.frame === "idle" || as.frame === "walk" || !stirs.off(z, p.id, room, now) ? as : { frame: "idle", words: SITS.has(as.frame) ? "standing for a moment, easing a leg" : "stopped for a moment, looking about" };
}
/** Drawn sitting: up again less often than one on their feet leaves off. */
const SITS = new Set(["write", "sit-with-a-mug", "feel-a-wrist", "sit-hat-down", "tell-him-wrong", "turn-the-harmonica", "draw-in-the-ale", "sit-at-the-table", "work-the-loom", "sit-shoes-off", "splice-a-rope", "scrape-an-oar", "sit-with-room", "sit-at-supper", "scrape-her-arms", "punch-the-strap", "lay-out-the-road", "darn-the-strap"]);
/** ...and one lying down gets up on its elbows, or sits. */
const DOG_UP: Partial<Record<DogFrame, { frame: DogFrame; words: string }>> = { "lie-and-watch": { frame: "sit", words: "sitting up, having a look round" }, rest: { frame: "lie-and-watch", words: "lying with its head up, only half awake" } };
const CAT_UP: ReadonlySet<CatFrame> = new Set<CatFrame>(["lie-in-the-sun", "keep-dry"]);
const catUp = (z: ZoneDO, c: Cat, f: CatFrame, room: string, now: number): boolean => CAT_UP.has(f) && stirs.off(z, c.id, room, now);
/** Whoever somebody can see breaks off now and then from what they are at (stirs.ts). The rooms where one just has, to be drawn again. */
function stir(z: ZoneDO, now: number, pets = new PetChoices(z, now)): Set<string> {
  const t = town(z), rooms = new Set<string>(), out = new Set<string>(), ours = theirs(z);
  for (const s of z.sessions.values()) if (ours.has(s.roomId) && !z.outOfWorld(s)) rooms.add(s.roomId);
  for (const room of rooms) {
    const beat = (id: string, how: stirs.How, still: boolean): boolean => stirs.beat(z, id, room, how, still || now < (t.acts.get(id)?.until ?? 0), now);
    let moved = false;
    for (const p of peopleIn(z, room, now)) {
      const { frame } = personAt(z, p, room, now), still = frame === "walk" || now < (t.stops.get(p.id)?.until ?? 0) || !!lateHome.spot(z, p.id) || smokes.smoking(z, p.id, now);
      moved = beat(p.id, frame === "idle" || frame === "walk" ? "stands" : SITS.has(frame) ? "sits" : "works", still) || moved;
    }
    for (const d of dogsIn(z, room, now, pets)) { const { frame } = dogAt(z, d, room, now, pets); moved = beat(d.id, frame === "rest" ? "sleeps" : frame === "lie-and-watch" ? "sits" : "stands", frame === "walk" || !!t.alert) || moved; }
    for (const c of catsIn(z, room, now, pets)) { const f = catDoing(z, c, room, now, pets); moved = beat(c.id, CAT_UP.has(f) ? "sleeps" : "stands", f === "walk" || f === "arch" || f === "hunt") || moved; }
    if (moved) out.add(room);
  }
  return out;
}
function personAt(z: ZoneDO, p: Person, room: string, now: number): { frame: string; words: string } {
  const stop = town(z).stops.get(p.id);
  if (stop && now < stop.until) return { frame: "idle", words: `standing talking to ${nameOf(stop.with)}` };
  const at = spotOf(z, p, now);
  if (at?.room !== room) return { frame: "walk", words: "on the way somewhere" };
  return at.words || !p.doing[room] ? { frame: "idle", words: at.words ?? "standing about" } : { frame: p.pose[room], words: p.doing[room] };
}
/** What a cat is at. */
function catDoing(z: ZoneDO, c: Cat, room: string, now: number, pets: PetChoices): CatFrame {
  const up = town(z).arched, want = catWants(z, c, pets);
  if (now >= up && now < up + ARCH_MS) return "arch";
  const hunt = catHunt.doing(z, c, room);
  if (hunt) return hunt.frame;
  if (room !== want) return "walk";
  if (cutter.room(z) === room) return "wait"; // and looks at her
  if (petFriends.catGoes(z, c)) return "wait";
  return CAT_FRAME[pets.cat(c).kind];
}
const CAT_FRAME: Record<petLife.CatKind, CatFrame> = { sun: "lie-in-the-sun", step: "wait", fish: "wait", with: "wait", hunt: "hunt", dry: "keep-dry" };
/** What one that is waiting is waiting for, where it is not the place that says so: in the words of the room, and of a look. */
function catWaits(z: ZoneDO, c: Cat, room: string, now: number, pets: PetChoices): { words: string; look: string } | undefined {
  const He = c.id === "the-ginger-cat" ? "He" : "She";
  if (cutter.room(z) === room) return { words: "sitting very upright, watching one place, and not blinking", look: `${He} is looking hard at one place. Now and then the head turns a little, as if the place had moved.` };
  if (petFriends.catGoes(z, c)) return { words: "sitting very upright, looking up at somebody it knows", look: `${He} is looking up, and has something to say, and is choosing when.` };
  const { kind, who } = pets.cat(c);
  if (kind === "fish") return { words: "sitting very upright, looking up at the fish on the wall", look: `${He} is looking at the fish, all the way along the line and all the way back.` };
  if (kind !== "with") return undefined;
  const p = who ? byId().get(who) : undefined;
  if (!p) return { words: "sitting very upright by the step, in case of crumbs", look: `${He} is not looking at the step. ${He} knows where the step is.` };
  return whereIs(z, p.id, now) === room ? { words: `sitting very upright, not far from ${p.name}`, look: `${He} has taken to ${p.name} lately, and would rather it were not talked about.` }
    : { words: "sitting very upright, waiting for a door to open", look: `${He} is waiting for ${p.name}, and has all day.` };
}
/** ...in words: the white one has heard nothing, and is only up because the others are. */
const catWords = (c: Cat, f: CatFrame): string => f === "arch" && c.arch ? c.arch : CAT_DOING[f];
const catIs = (z: ZoneDO, c: Cat, room: string, now: number, pets: PetChoices): string => {
  const f = catDoing(z, c, room, now, pets);
  if (catUp(z, c, f, room, now)) return "sitting up, having a look about";
  return (f !== "arch" && catHunt.doing(z, c, room)?.words) || (f === "wait" && catWaits(z, c, room, now, pets)?.words) || catWords(c, f);
};
/** What a dog is at, the same two ways. */
function dogDoing(z: ZoneDO, d: Dog, room: string, now: number, pets: PetChoices): { frame: DogFrame; words: string; look?: string } {
  const as = dogAt(z, d, room, now, pets), up = DOG_UP[as.frame];
  return up && stirs.off(z, d.id, room, now) ? { ...up, look: `It is ${up.words}.` } : as;
}
function dogAt(z: ZoneDO, d: Dog, room: string, now: number, pets: PetChoices): { frame: DogFrame; words: string; look?: string } {
  const alert = town(z).alert;
  if (alert && now < alert.until) {
    const near = alert.way === room;
    return { frame: "sit", words: now < alert.at + BARK_MS ? `on its feet, barking ${near ? "at something close by" : `toward ${placeName(z, alert.way)}`}`
      : near ? "sitting up, with its eye on something close by" : `sitting up and looking out past ${placeName(z, alert.way)}` };
  }
  if (room !== (petFriends.dogGoes(z, d.id) ?? pets.dog(d).room)) {
    if (cutter.near(z, room)) return { frame: "sit", words: "stopped where it is with its hair up, and it will not come any farther", look: "It has stopped, with its hair up, and it is not you it is looking at." };
    return { frame: "walk", words: cutter.room(z) === room ? "on its way out, with its tail down" : "trotting through" };
  }
  if (petFriends.dogGoes(z, d.id)) {
    const s = petFriends.walksWith(z, d.id, room);
    return s ? { frame: "sit", words: `sitting by ${s.name}`, look: "It is sitting up, and looking at one face and no other." } : { frame: "sit", words: "sitting up, looking the way somebody went", look: "It is sitting up, looking the way somebody went." };
  }
  const { kind, who } = pets.dog(d), p = who ? byId().get(who) : undefined;
  if (kind === "guard") return { frame: "lie-and-watch", words: "lying with its head up, facing out of the town", look: "It is lying with its head up, facing out of the town, and it does not turn round for you." };
  if (kind === "rest") return { frame: "rest", words: "asleep by the wall, with one ear up" };
  return { frame: "lie-and-watch", words: p && whereIs(z, p.id, now) === room ? `lying down not far from ${p.name}, with its ears up` : "lying down with its ears up" };
}
/** Every room any of them is ever at anything in. */
const THEIRS: ReadonlySet<string> = new Set([...FARM_ROOMS, ...FIELDS, ...SHORE, ...ISLE, ...HUTS, ...Object.values(life.LOOKOUT).map(([r]) => r), ...UNTHANK_ROOMS, ...Object.values(acts.ACTS).flatMap((a) => Object.keys(a)), ...CATS.flatMap((c) => [c.day, c.dusk, c.night, c.wet])]);
/** ...and, for the one day some of them are up there, Godleave's. */
const THEIRS_UP: ReadonlySet<string> = new Set([...THEIRS, ...PART_OF.keys()]);
const theirs = (z: ZoneDO): ReadonlySet<string> => finale.theDay(z) ? THEIRS_UP : THEIRS;
/** Who is at something in a room, for town-acts.ts to tell of: nobody who is only going through, or busy with
 *  what the whole room is watching. */
function atIt(z: ZoneDO, room: string, now: number): acts.Doer[] {
  if (!theirs(z).has(room)) return [];
  const t = town(z), out: acts.Doer[] = [], pets = new PetChoices(z, now);
  const add = (who: Person | Dog | Cat, as: string, lines: string[] | undefined): void => {
    const frame = lines === acts.COMPANY ? "company" : as;
    if (lines && now >= (t.acts.get(who.id)?.until ?? 0)) out.push({ id: who.id, name: who.name, frame, lines: lines.map((l) => l.replace("{A}", cap(who.name))) });
  };
  const here = peopleIn(z, room, now);
  for (const p of here) { const { frame } = personAt(z, p, room, now); if (frame !== "walk" && (frame === "idle" || !stirs.off(z, p.id, room, now))) add(p, frame, frame === "idle" && !(p.doing[room] && !spotOf(z, p, now)?.words) ? (here.length > 1 ? acts.COMPANY : undefined) : acts.ACTS[p.id]?.[room]); }
  for (const d of dogsIn(z, room, now, pets)) if (!petFriends.dogGoes(z, d.id)) { if (stirs.off(z, d.id, room, now)) continue; const { frame } = dogDoing(z, d, room, now, pets); add(d, frame, acts.BEAST_ACTS[`${room}:${frame}`] ?? acts.BEAST_ACTS[frame]); }
  for (const c of catsIn(z, room, now, pets)) { const frame = catDoing(z, c, room, now, pets); if (catUp(z, c, frame, room, now)) continue; add(c, frame, (frame !== "arch" && catHunt.doing(z, c, room)?.lines) || (acts.BEAST_ACTS[`${c.id}:${frame}`] ?? acts.BEAST_ACTS[frame])); }
  return out;
}
/** ...and what an ear against the way in makes of them (`listen`). */
export function heardAt(z: ZoneDO, room: string, now = Date.now()): { noise: acts.TownNoise; words: string } | null {
  if (!stands(z)) return null;
  const all = atIt(z, room, now).map((d) => acts.soundOf(d.id, d.frame)!), noise = all.find((k) => acts.LOUD.has(k)) ?? all[0];
  return noise ? { noise, words: acts.HEARD[noise].replace(" {dir}", "").replace(/^[A-Z]/, (c) => c.toLowerCase()).replace(/\.$/, "") } : null;
}
/** Who of them this wanderer sees in the room, and the frame each is in: "as:write", or, for
 *  something of the moment, "as:write|talk:<when it began>:<seconds left of it>". */
export function drawn(z: ZoneDO, s: Session, now = Date.now()): { id: string; state: string }[] {
  const room = s.roomId;
  if (!stands(z)) return [];
  const frames = framesIn(z, room, now);
  if (!frames.length || !z.litFor(s)) return []; // the words name nobody in the dark either
  const acts = town(z).acts;
  const state = (id: string, frame: string): { id: string; state: string } => {
    // what the whole room is watching comes before what is for you alone
    const act = [acts.get(id), acts.get(id + "|" + s.pubkey)].find((a) => a && now < a.until);
    return { id, state: `as:${frame}${act ? `|${act.frame}:${act.at}:${((act.until - now) / 1000).toFixed(1)}` : stirs.steps(z, id, room, now)}` };
  };
  return frames.map(([id, frame]) => state(id, frame));
}

// ---- what a person can do about them ------------------------------------------------
/** The lines a look at the room adds. */
export function roomLines(z: ZoneDO, room: string, now = Date.now()): string[] {
  if (!stands(z)) return [];
  const pets = new PetChoices(z, now);
  const out = peopleIn(z, room, now).map((p) => `${cap(p.name)} is here, ${personDoing(z, p, room, now).words}.`);
  const paper = room === GREEN ? greenLine(z) : posters.line(z, room);
  if (paper) out.unshift(paper);
  for (const d of dogsIn(z, room, now, pets)) out.push(`${cap(d.name)} is here, ${dogDoing(z, d, room, now, pets).words}.`);
  for (const c of catsIn(z, room, now, pets)) out.push(`${cap(c.name)} is here, ${catIs(z, c, room, now, pets)}.`);
  if (lampLit(z, room, now)) out.unshift(LAMP_LIT);
  if (room === BAKEHOUSE && lit(z, room, now)) out.unshift(OVEN_LIT);
  if (isNight(now) && roofed(room) && !HUT_ROOMS.has(room) && shutUp(z, room, now)) {
    out.push(fullMoonTonight(now) === "blood" ? MOON_NIGHT : BARRED_NIGHT);
  }
  const bar = isNight(now) ? town_.barLine(z, room, events.townDoused(z, room)) ?? lamps.barLine(z, room, now) : null;
  if (bar) out.push(bar);
  return out;
}

/** Everybody who sleeps here has gone through and shut the door: not while one of them is still sat up. */
function shutUp(z: ZoneDO, room: string, now: number): boolean {
  const live = about(z).filter((p) => homeOf(z, p) === room);
  return live.length > 0 && live.every((p) => whereIs(z, p.id, now) === null);
}

/** Who of them a word means, if they are in this room. */
export function named(z: ZoneDO, room: string, arg: string): Person | Dog | Cat | undefined {
  if (!arg || !stands(z)) return undefined;
  return [...peopleIn(z, room), ...dogsIn(z, room), ...catsIn(z, room)].find((p) => nameMatches(p.name, arg));
}

function book(z: ZoneDO): Record<string, number> {
  try { return JSON.parse(z.events.get("unthank")?.data ?? "{}").struck ?? {}; } catch { return {}; }
}
/** Has this wanderer struck one of them lately? Nobody but the keeper deals with them if so. */
export function shunned(z: ZoneDO, pubkey: string, now = Date.now()): boolean {
  return (book(z)[pubkey] ?? 0) > now;
}

/** They will have nothing to do with this one for a while. */
export function remember(z: ZoneDO, pubkey: string, now = Date.now()): void {
  const struck = Object.fromEntries(Object.entries(book(z)).filter(([, until]) => until > now));
  // the time on a job of theirs does not run while they will not see you to settle it
  const more = now + SHUN_MS - Math.max(now, struck[pubkey] ?? 0), items = z.sessions.get(pubkey)?.items;
  for (const [id, j] of z.jobsTaken ?? []) if (byId().has(j.job.by) && items?.some((c) => c.journalId === id)) {
    if (!(j.job.own && FARMER_IDS.has(j.job.by))) j.at += more;
    else if (farmWork.waits(j.job.own)) j.wait = (j.wait ?? 0) + more; // the day it was taken stands: what was done since is told by it
  }
  struck[pubkey] = now + SHUN_MS;
  z.events.set("unthank", { phase: "idle", until: Number.MAX_SAFE_INTEGER, data: JSON.stringify({ struck }) });
  z.markSimDirty?.();
}
/** Somebody has raised a hand to one of them. */
export function strike(z: ZoneDO, s: Session, who: Person | Dog | Cat, now = Date.now()): void {
  const Who = cap(who.name);
  if (!byId().has(who.id)) {
    if ("pat" in who) return z.send(s, `${Who} is not there when the blow is. It is on top of something, washing a foot, and has never seen you before in its life.`);
    z.send(s, `${Who} is not there when the blow is. It stands off at the length it has judged you to be, and looks at you.`);
    return;
  }
  remember(z, s.pubkey, now);
  gab.hear(z, "struck", s.name, who.name, s.roomId);
  const t = town(z);
  t.stops.clear();
  t.shutUntil = now + SHUT_MS;
  smokes.putOut(z);
  z.send(s, `You strike ${who.name}, and it does no more than turn them half round. They put a hand to it, and look at you, ${ISLE.has(s.roomId) || SHORE.has(s.roomId) ? "and then they have gone in, and there is a bar across the door." : onFarm(who.id) ? "and then they are gone round the corner of something, and a long way off a door is barred, and then another." : UNTHANK_ROOMS.has(s.roomId) ? "and then they are through a door and the bar is down. All along the street the other doors are shutting." : "and then they leave what they were doing and go, back toward the town, and the doors there will be shut to you."}`, "dmgout");
  z.roomFeed(s.roomId, `${s.name} strikes ${who.name}. ${ISLE.has(s.roomId) || SHORE.has(s.roomId) ? cap(who.name) + " goes in, and bars the door." : onFarm(who.id) ? cap(who.name) + " goes, and a long way off doors are being barred." : UNTHANK_ROOMS.has(s.roomId) ? "The street empties, and the doors shut one after another." : cap(who.name) + " goes, back toward the town."}`, s.pubkey, false);
  const rooms = new Set<string>([s.roomId]);
  for (const p of everyone()) {
    const at = t.at.get(p.id);
    if (at) rooms.add(at);
    t.at.set(p.id, null);
  }
  for (const r of rooms) {
    if (r !== s.roomId) z.roomFeed(r, !UNTHANK_ROOMS.has(r) ? "Somebody shouts, over toward the town. In a moment there is nobody here, and a bar drops." : "Somebody shouts in the street. In a moment there is nobody here, and a bar drops.", undefined, false);
    z.refreshRoomCtx(r);
  }
}

// ---- the wild things and the town -----------------------------------------------------
// The country in pieces, as it is with the town taken out of it: a home in another
// piece than this one can only be reached through the street.
const piecesBy = new WeakMap<object, Map<string, number>>();
function pieces(z: ZoneDO): Map<string, number> {
  const world = z.world!;
  let m = piecesBy.get(world);
  if (!m) {
    m = new Map();
    let n = 0;
    for (const start of Object.values(NORTH_GROUND).flat()) {
      if (m.has(start) || UNTHANK_ROOMS.has(start) || !world.rooms.has(start)) continue;
      n++;
      const queue = [start];
      m.set(start, n);
      for (const r of queue) for (const e of world.exits.get(r) ?? []) {
        if (m.has(e.to_room) || UNTHANK_ROOMS.has(e.to_room) || z.regionOf(e.to_room) !== "north") continue;
        m.set(e.to_room, n);
        queue.push(e.to_room);
      }
    }
    piecesBy.set(world, m);
  }
  return m;
}
/** Prey a hunter cannot get to: up in Godleave from below, or in the town, unless it is starving
 *  and nobody keeps the watch (wildWays). It does not set out after it. */
export function preyShut(z: ZoneDO, c: Creature, room: string): boolean {
  if (UNTHANK_ROOMS.has(room)) return !UNTHANK_ROOMS.has(c.roomId) && !(STARVE_HUNTERS.has(c.templateId) && (c.hunger ?? 0) >= STARVING_AT && !town_.watched(z));
  return z.regionOf(room) === "goodleave" && z.regionOf(c.roomId) !== "goodleave";
}
/** THE WAY HOME THROUGH THE STREET (2026-12-28), asked only of an animal walking home from off its
 *  ground, when no way it was left goes any nearer (ai.ts). There is a way round by the moss, but a
 *  walk home steers by the shortest (routes.ts): shut out here, it stepped back and forth between
 *  two fields for good. An errand, a hunt or a fright never opens it. */
export function homeByStreet<E extends { to_room: string }>(z: ZoneDO, c: Creature, ways: E[], walk: (from: string, to: string) => number): E[] {
  if (!c.home || UNTHANK_ROOMS.has(c.roomId) || !ways.some((e) => UNTHANK_ROOMS.has(e.to_room))) return [];
  if (THIEVES.has(c.templateId) && !BEAST_THIEVES.includes(c.templateId)) return []; // no robber comes in
  const far = walk(c.roomId, c.home);
  return ways.filter((e) => UNTHANK_ROOMS.has(e.to_room) && !z.world!.entryRooms.has(e.to_room) && walk(e.to_room, c.home!) < far);
}
/** The ways a wild thing takes in the north: not up into Godleave, which is a climb, and
 *  not into Unthank off the fields, unless it is starving or the road home runs through. */
export function wildWays<E extends { to_room: string }>(z: ZoneDO, c: Creature, ways: E[]): E[] {
  if (z.regionOf(c.roomId) !== "north") return ways;
  const outside = ways.filter((e) => !HOUSES.has(e.to_room) || c.home === e.to_room); // the straw man a burnt farm is left to sits in its house
  if (!outside.length && !HOUSES.has(c.roomId)) return []; // a bird down on the West Rocks or the Bench Rocks: the way off them is the way it came
  if (outside.length) ways = outside; // one already in walks out
  if (c.templateId === BRIDGE_HOLDER || (HOOKMEN.includes(c.templateId) && c.home === TOLL_POST)) return ways; // his walk goes as far as the East Bar (north-events.ts)
  const climbs = ways.filter((e) => z.regionOf(e.to_room) !== "goodleave");
  if (climbs.length) ways = climbs; // never strands
  if (townRat(c)) return ways; // it lives here (north-rats.ts)
  if (UNTHANK_ROOMS.has(c.roomId) || !ways.some((e) => UNTHANK_ROOMS.has(e.to_room))) return ways;
  if (STARVE_HUNTERS.has(c.templateId) && (c.hunger ?? 0) >= STARVING_AT && !town_.watched(z)) return ways; // a full town has a watch on it
  const here = pieces(z).get(c.roomId), home = c.home ? pieces(z).get(c.home) : undefined;
  if (home !== undefined && home !== here && (!THIEVES.has(c.templateId) || BEAST_THIEVES.includes(c.templateId))) return ways; // no robber comes in
  const open = ways.filter((e) => !UNTHANK_ROOMS.has(e.to_room));
  return open.length ? open : ways;
}


export const linesOf = (id: string): string[] => byId().get(id)?.says ?? [];
export const _test = { town, nextOf, tidyTalk };
