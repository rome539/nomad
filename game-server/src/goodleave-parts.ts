// THE TEN PARTS OF GODLEAVE (2026-12-24, and the top street 2026-12-30; new-countries-plan.md, "Godleave won back").
// Rooms and words only: how a part is won, kept and lost is goodleave-lamps.ts.
export interface Part {
  id: string; name: string;
  lamp: string; hangs: string;                       // the room its lamp is in, and where in it
  rooms: string[];
  work: [string, string][];                          // Unthank's people in it by day: the room, and what they are at
}
const rooms = (s: string): string[] => s.trim().split(/\s+/).map((r) => r === "unthank-side" ? r : "the-" + r);

export const PARTS: Part[] = [
  { id: "gate", name: "Gate Side", lamp: "the-inner-gate", hangs: "on a chain from the joists",
    rooms: rooms(`town-gate gate-passage porters-arch crouching-arch inner-gate high-street tanners-turn shuttered-row market-foot
      winch-room arrow-slits guard-room corner-tower bricked-window broken-stair gate-loft`),
    work: [["the-gate-passage", "Two people from Unthank are taking the sheets off the handcarts, one at a time, and folding them."],
      ["the-crouching-arch", "A man from Unthank is up on a trestle with his ear to the crown of the arch and a new wedge in his hand."],
      ["the-high-street", "Somebody from Unthank is sweeping the street, from the middle outward, and has done about four doors."]] },
  { id: "north", name: "the north lanes", lamp: "the-long-room", hangs: "over the head of the long table",
    rooms: rooms("broken-loom weavers-room sleepers-row long-room wall-houses wall-corner flour-room bakers-oven north-passage"),
    work: [["the-long-room", "A woman from Unthank is stacking the forty plates, and has stopped at one of them."],
      ["the-bakers-oven", "Somebody has got half of himself into the oven with a candle, and is saying from in there that there is nothing wrong with it."],
      ["the-broken-loom", "A man from Unthank is laying the pieces of the loom out on the floor in the shape of a loom."]] },
  { id: "east", name: "the east rows", lamp: "the-lamp-brackets", hangs: "on the first of the brackets",
    rooms: rooms("market-stair lamp-brackets chained-shop squeezed-shops ladder-turn blind-end"),
    work: [["the-squeezed-shops", "Two men from Unthank are taking the new wall down by hand, and passing the bottles out of it along to a third."],
      ["the-chained-shop", "Somebody from Unthank is writing down what is in the shop, and has written the same thing twice."]] },
  { id: "coopers", name: "the Cooper's lanes", lamp: "the-lanes-meeting", hangs: "on a nail in the great post",
    rooms: rooms(`short-steps hide-room tanners-hole back-stair wash-house dripping-arch poors-row corded-doors leaning-fronts pinch-lane
      lanes-meeting coopers-row coopers-door crooked-stair wall-lane ladder-window box-stair narrow-kitchen`),
    work: [["the-coopers-row", "Staves are being carried out by the armful. The man from Unthank who has them says that they are as good as the day they were bent."],
      ["the-wash-house", "Somebody from Unthank has got the pump to give a cupful, and is showing it to somebody else."],
      ["the-corded-doors", "A woman from Unthank goes from door to door with a knife, and cuts the cord on each, and knocks before she looks in."]] },
  { id: "market", name: "the Market", lamp: "the-market-cross", hangs: "under the little roof of the cross",
    rooms: rooms(`north-stalls stairhead charter-stone corn-side market-cross weighing-beam loft-stair butter-side empty-stalls arcade
      notice-wall coopers-stair sack-loft hoist-beam long-drop hoist-door`), // the hoist lets down into it
    work: [["the-empty-stalls", "Two people from Unthank are putting a stall together out of three, and arguing over whose turn it was to bring nails."],
      ["the-weighing-beam", "A child from Unthank is standing in one pan of the scales, and is being told to come out of it."],
      ["the-notice-wall", "Somebody from Unthank is taking the notices down and has kept the pins in a row along his sleeve."],
      ["the-sack-loft", "Sacks are going out of here by the twenty. Somebody from Unthank is sitting down in the nest with the good book, only to look."]] },
  { id: "church", name: "the Church", lamp: "the-nave", hangs: "on a long cord from the roof",
    rooms: rooms("church-door nave vestry ringers-arch ringers-stair great-bell tower-ladder belfry-hatch"),
    work: [["the-nave", "A few people from Unthank are turning the small bench round to face the way the others do."],
      ["the-great-bell", "A man from Unthank has wrapped the clapper in his coat, and is reading the lip of the bell with a finger."]] },
  { id: "west", name: "the west lofts", lamp: "the-loft-head", hangs: "on the wall, over the painted hand",
    rooms: rooms(`crossed-beams pigeon-loft drying-loft loft-head gaolers-loft lock-up thatch-space belfry-step lead-valley
      chimney-stacks cold-flue swallows-loft`),
    work: [["the-drying-loft", "Somebody from Unthank is taking the washing in."],
      ["the-pigeon-loft", "A boy from Unthank has put the shutters back, and is waiting with a handful of corn, and has been told that it may take a year."]] },
  { id: "lofts", name: "the east lofts", lamp: "the-loft-door", hangs: "over the scrubbed step",
    rooms: rooms(`low-rafters plank-walk store-loft loft-door roof-stair grain-store far-grain hoist-walk
      knocked-through-wall skylight deck-ladder slipped-tiles rope-loft attic-beds`),
    work: [["the-grain-store", "Two people from Unthank are running the grain through their fingers. One of them bites a piece, and nods, and goes on nodding."],
      ["the-slipped-tiles", "A man from Unthank is out on the slope with a rope round him, handing tiles in and being handed others."]] },
  { id: "top", name: "the top street", lamp: "the-top-street", hangs: "on the front of the tallest house",
    rooms: rooms(`top-landing tiled-passage coat-pegs stopped-clock window-seat glass-cupboards top-street brass-knockers streets-end
      covered-chairs card-room portraits sewing-chair small-beds nursery panelled-hall boot-room bell-wires
      servants-stair serving-door long-table swept-hearth painted-room back-kitchen cold-larder best-bedroom
      linen-presses washstand clerks-room ledger-shelves seal-press burnt-papers robing-room tall-hats show-of-hands
      waiting-bench last-stair side-door gaolers-stair barred-door`),
    work: [["the-card-room", "Two people from Unthank are sweeping dried peas off the tables into a sack, and counting them."],
      ["the-back-kitchen", "Somebody from Unthank has carried the biggest pan out from the wall and is scouring it again, though it is clean."],
      ["the-waiting-bench", "A man from Unthank is reading the list on the wall aloud, one name after another, and not hurrying."]] },
  { id: "floor", name: "the High Floor", lamp: "the-aldermans-table", hangs: "on the table, on top of the minutes",
    rooms: rooms(`west-beacon cracked-lead lock-up-hatch flagstaff long-view-north roof-stairhead cold-chimneys north-walk rain-butts road-side
      west-walk aldermans-table aldermans-chair town-chest east-walk downs-side gallery-rail south-walk burnt-signals unthank-side
      south-corner loose-boards old-banner rook-stacks deck-stairhead`),
    work: [["unthank-side", "Four or five people from Unthank are standing along the rail with their hands on it, looking for their own chimneys."],
      ["the-rain-butts", "Somebody from Unthank is caulking a butt, and has a second one done and standing full."]] },
];

export const PART = new Map(PARTS.map((p) => [p.id, p]));
export const PART_OF = new Map(PARTS.flatMap((p) => p.rooms.map((r): [string, Part] => [r, p])));

/** What is written of a room that is not so with a lamp lit in it. */
export const LIT_TEXT: Record<string, [string, string]> = {
  "the-lamp-brackets": ["and every lamp is clean and trimmed and empty. An oil can sits under the last on the left. It has been turned upside down to drain.",
    "and every lamp is clean and trimmed, and every one of them is lit. An oil can sits under the last on the left. It has been turned the right way up."],
  "the-nave": ["The nave has lost all its light.", "The nave has lost all its windows, and has one lamp."],
};
/** ...and outside it, with every lamp in the town lit. */
export const WON_TEXT: Record<string, [string, string]> = {
  "the-south-slope": ["Not one window is open.", "The windows are open, and there is a light in every one of them."],
  "the-shut-windows": ["with a row of small windows in it, all shut, a long way out of reach.", "with a row of small windows in it, a long way out of reach. Every one of them is open, with a light in it."],
};
/** ...and from everywhere out of doors that has the town in its picture, by the picture. */
export const WON_FROM: Record<string, string> = {
  "goodleave-far-road": "Up on the hill there are lights in Godleave, a whole row of windows, yellow and steady.",
  "goodleave-far-downs": "Across the downs Godleave stands up on its hill, with lights in its windows.",
  "goodleave-wall": "High over you the windows of Godleave are open, and there is a light in every one of them.",
};
export const LIT_AMBIENT = [
  "A moth goes by, toward the lamp. There has not been one in here for a very long time.",
  "Somewhere past the edge of the light a door is tried, gently, and let go of.",
  "The lamp spits, and steadies.",
  "Your shadow is on the wall, and it is only the one.",
  "A rope takes up its slack somewhere, a good way off, and holds.",
];
/** While the last lamp is fought over. */
export const LAST_AMBIENT = [
  "Boards speak, one after another, all going the same way.",
  "Bare feet go by, a good many of them, in step.",
  "Somebody heavy is knocking a stick on the floor as he walks, a good way off.",
];
export const THROUGH_AMBIENT = [
  "Somebody goes through with a hurdle on their back, looking straight ahead, a good deal faster than anybody needs to with a hurdle.",
  "Two people come through from the gate, talking loudly, and stop talking, and start again when they are nearly at the other end.",
  "A dog goes by on a string, with somebody on the end of it. The dog has its tail up.",
];
