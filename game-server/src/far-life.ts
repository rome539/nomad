// WHAT IS NEW IN THE LANDS ROUND THE EDGES (2026-12-26; new-countries-plan.md). Names, rooms
// and lines only: works-life.ts spreads them in with the lake's and the quarry's. What they do
// is far-north.ts. Three kinds, and all of them alive:
//   the Waller      chief of the robbers on the Walled Hill, who builds walls to wait behind
//   lace-pickers    in the Black Tarns, long in the body, and clever with their fingers
//   the Stander     a bird as tall as the Standing Stones, standing among them
import { FAR_LANDS } from "./north-far";

export const WALLER = "the-waller", LACE_PICKER = "lace-picker", STANDER = "the-stander";
export const FAR_NEW = [WALLER, LACE_PICKER, STANDER];
/** The edge of a pool, by the rooms' own words, where something could reach a boot from below. */
export const TARN_ROOMS = new Set(FAR_LANDS.tarns!.filter((r) => !["the-drained-tarn", "the-stones-in-sight"].includes(r)));
export const STONE_ROOMS = new Set(FAR_LANDS.stones!);

export const FAR_MOVE: Record<string, string> = {
  [WALLER]: "Somebody heavy goes {dir}, unhurried, and one stone knocks on another as he passes.",
  [LACE_PICKER]: "Something wet is drawn over rock {dir}, a long way of it, and slides in.",
  [STANDER]: "One foot comes down {dir}, and the ground hears it. After a time there is another.",
};
export const FAR_STILL: Record<string, string> = {
  [WALLER]: "a stone being turned over, and tried, and turned over again",
  [LACE_PICKER]: "very small wet sounds, like somebody undoing a knot",
  [STANDER]: "slates settling, one over another",
};
export const FAR_PRINTS: Record<string, string> = {
  [WALLER]: "wide boots, set down square, with stone dust in them",
  [LACE_PICKER]: "a wet groove as wide as a door, and a hand on each side of it, all fingers",
  [STANDER]: "three toes, each as long as your arm, sunk to the depth of a hand",
};
export const FAR_HURT: Record<string, { out: string; in_: string }> = {
  [WALLER]: { out: "goes over the wall {dir}, and a stone comes off the top after him.", in_: "comes over the wall, and puts the stone back that he knocked off." },
};
export const FAR_HIT: Record<string, string[]> = {
  [WALLER]: ["brings the long hammer round into your ribs", "hits you with a cope stone he has in his other hand", "walks you back against the wall, and leans"],
  [LACE_PICKER]: ["gets both hands round your ankle and turns it", "bites, sideways, with a mouth as wide as its head", "puts a loop of itself against you and shoves"],
  [STANDER]: ["drives the beak down at you like a post into the ground", "puts one foot on you, and stands on it", "swings its whole neck, and the side of the beak catches you"],
};
export const FAR_VITALS: Record<string, string[]> = {
  [WALLER]: ["sets you against the wall like a stone he is not sure of, and knocks you in"],
  [LACE_PICKER]: ["has you under, and undoes you, one button at a time"],
  [STANDER]: ["looks at you with one eye, then with the other, and the beak comes down"],
};
export const FAR_WITNESSED: Record<string, string[]> = {
  [WALLER]: ["The Waller takes a stone out of the wall, looks at the hole, and puts in a better one.", "The Waller deals four cards on a slab, face up. They are all kings."],
  [STANDER]: ["The Stander does not move. It goes on for so long that you begin to be sure of it.", "One of the stones shuts its eye."],
};
export const FAR_LOOKS: Record<string, string> = {
  [WALLER]: "He was paid by the yard once, and he was the best there was. Half of these walls are his, and the top half of the rest. He has built every one of them with somewhere to stand. He does not think of it as robbing. People come through his fields, and he takes something for the use of the walls.",
  [LACE_PICKER]: "It has no use for boots. It has a great many, all the same, down there in the dark, and not one of them has a knot left in it. It is as smooth as a wet stone all the way along, and there is a good deal of the way. The fingers go on moving while it looks at you.",
  [STANDER]: "It has stood here as long as they have. The stones were put up round it, maybe, or it came and stood with them because they were the right height and did not talk. It turns its head to look at you out of one side, and there is lichen on the eyelid.",
};
