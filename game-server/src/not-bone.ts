// THE DEAD THAT ARE NOT BONE (2026-12-23). HOLLOW speaks for a skeleton: it falls in a clatter
// of loose bone, chips and cracks on the way, and has two red eyes on a blood moon. Four things
// are hollow in every way that counts and made of something else, so they are told in their own.
import { CHALK_MAN } from "./places-life";
import { HEAPER, STRAW_MAN, UNDER_ROWER } from "./works-life";

/** How it goes down. {A} is its name with a capital, {n} without. */
const FALLS: Record<string, string[]> = {
  [CHALK_MAN]: ["{A} cracks across the middle, and is a heap of broken chalk.", "You put {n} down. He lies on his back with one arm flung out, and goes to lumps."],
  [HEAPER]: ["{A} slumps, and goes on slumping, and is a heap of mud with roots in it.", "You knock the last of the shape out of {n}. It is only mud."],
  [STRAW_MAN]: ["{A} folds in the middle, and is a coat on the ground.", "You knock the stuffing out of {n}, and there was nothing else."],
  [UNDER_ROWER]: ["{A} lets go of everything, and the lake runs out of him and stops.", "You put {n} down. He looks up, past you, the way he always did."],
};
/** ...retold for the crowd. {k} did it. */
const CROWD: Record<string, string[]> = {
  [CHALK_MAN]: ["{k} breaks {n} into lumps."], [HEAPER]: ["{k} knocks {n} back into mud."],
  [STRAW_MAN]: ["{k} knocks the stuffing out of {n}."], [UNDER_ROWER]: ["{k} puts {n} down, and the lake runs out of him."],
};
/** Whole, hurt, badly hurt, nearly done. Chalk chips and cracks, as bone does. */
const STATE: Record<string, [string, string, string, string]> = {
  [HEAPER]: ["whole", "dented", "slumping", "losing its shape"],
  [STRAW_MAN]: ["whole", "leaking straw", "half empty", "nearly all coat"],
  [UNDER_ROWER]: ["whole", "cut about", "badly cut about", "hardly holding together"],
};
/** What the blow finds: a point, an edge, a weight. A drowned man has bones, but nothing dry about him. */
const TELLS: Record<string, { point: string[]; edge: string[]; blunt: string[] }> = {
  [CHALK_MAN]: { point: ["the point goes in, and a flake as big as your hand comes off round it", "the point drills into the chalk and brings out powder"],
    edge: ["the edge leaves a scratch in him, and a little powder", "it is like cutting a wall"], blunt: ["a crack runs through him from one side to the other", "a lump of him comes off and rolls away"] },
  [HEAPER]: { point: ["the point goes in through the mud as far as a root", "the mud lets it in, and is slow to let it out"],
    edge: ["the mud closes up behind the edge", "there is nothing in there to bleed, only water"], blunt: ["the blow goes in to the wrist, and a good deal of mud comes off", "a root snaps somewhere inside it"] },
  [STRAW_MAN]: { point: ["the point goes in at the front and out at the back, with straw on it", "it slips in between two buttons"],
    edge: ["the coat opens, and there is straw behind it", "the edge brings out a handful of straw"], blunt: ["the coat folds round the blow, and chaff flies out of the neck", "something that was holding the straw together lets go"] },
  [UNDER_ROWER]: { point: ["the point goes in, and lake water comes out round it", "it goes in as if into wet sand"],
    edge: ["the cut opens white, and only water runs out of it", "it does not bleed. It drips"], blunt: ["water comes out of him with the blow, and goes on coming", "something soft gives, and stays given"] },
};
/** The blow that ends it at once: "You ...". */
const ENDS: Record<string, string[]> = {
  [CHALK_MAN]: ["find the crack in {n} and break him along it", "knock the head off {n}, and the rest forgets how to stand"],
  [HEAPER]: ["hit the one root that is holding {n} together", "go straight through the middle of {n}, and the top comes down after it"],
  [STRAW_MAN]: ["break the pole up the back of {n}", "take the string out of {n}, and all the straw comes after it"],
  [UNDER_ROWER]: ["break the hold of whatever was keeping {n} on his feet", "let the lake out of {n}, all at once"],
};
/** What lies where it fell: fresh, and after. */
const LEFT: Record<string, [string, string]> = {
  [CHALK_MAN]: ["Lumps of broken chalk lie about here, very white.", "There is chalk trodden into the ground here."],
  [HEAPER]: ["A great heap of wet mud lies here, with black roots in it.", "A heap of mud has dried here, and cracked."],
  [STRAW_MAN]: ["Loose straw is blowing about here.", "There is old straw trodden in here."],
  [UNDER_ROWER]: ["A cloud of silt hangs in the water here, going down slowly.", "There is a paler patch on the bottom of the lake here, a long way down, about as long as a man."],
};
/** Nothing there to look out of, or to say a name with. */
const BLANK = new Set([CHALK_MAN, HEAPER, STRAW_MAN]);

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
export const blank = (id: string): boolean => BLANK.has(id);
export const falls = (id: string, name: string): string[] | undefined => FALLS[id]?.map((l) => l.replace("{A}", cap(name)).replace("{n}", name));
export const crowd = (id: string): string[] | undefined => CROWD[id];
export const tell = (id: string, by: "point" | "edge" | "blunt"): string[] | undefined => TELLS[id]?.[by];
export const ends = (id: string): string[] | undefined => ENDS[id];
export const left = (id: string | undefined, fresh: boolean): string | undefined => (id ? LEFT[id]?.[fresh ? 0 : 1] : undefined);
export function state(id: string, f: number): string | undefined {
  const w = STATE[id];
  return w && (f >= 1 ? w[0] : f > 0.66 ? w[1] : f > 0.33 ? w[2] : w[3]);
}
