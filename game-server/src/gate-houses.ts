// THE THREE HOUSES OUT ON THE NORTH ROAD (2026-12-31). What a keeper tells, and what his back
// room looks like, went by the country his gate stands in, and the north has four gates: so the
// Broom House, the Carriage House and the Bridge House all told Unthank's story from Unthank's
// kitchen, with a neighbour's clock through the wall and not a neighbour for a mile. Each has
// its own now, by its own room. Unthank's gatehouse keeps what it had (zone-data.ts, `north`).
//
// A place in each story is kept under the room's own name, beside the countries' (lore.keeperTold).
// The lines hold at any hour and in any weather, and whether or not the wright has the bridge up.
export interface GateHouse { room: string; about: string[]; tells: string[] }
export const GATE_HOUSES: Record<string, GateHouse> = {
  "the-broom-house": {
    room: "The binding room at the end of the broom house, warm and close, with a floor you could eat off. The keeper's hatch is shut in the far wall; a bench runs under it, and the fire keeps its coals. Heather stalks are stacked either side of the hearth to start it with. The pond and the road are on the other side of the door, and the heath is on the other side of those.",
    about: [
      "A sprig of dry heather drops out of the thatch, and lies on the clean floor looking guilty.",
      "The keeper comes out with a broom, sweeps a part of the floor that was swept already, and goes back in.",
      "Bundles of brooms shift in the rafters, a dozen at a time, and settle.",
      "There is a groove in the edge of the bench, a thumb deep, where the bindings were pulled tight.",
      "The whole room smells of heather, and a little of the pond.",
      "A hank of split bramble hangs on a nail, gone too dry to bind anything.",
    ],
    tells: [
      "The keeper looks along the rafters, as if he were counting. \"Four thousand, near enough,\" he says. \"Nobody has come for them.\"",
      "\"Broom-squires, they were called. Nobody knighted them. They had a hut each on the heath, and a knife, and they cut ling from first light and came in here with it on their backs.\"",
      "\"There's a right way to do it. Three rounds of split bramble, pulled in against the edge of that bench with your foot up on the wall. Two rounds and it comes to bits. Four, and you're showing off.\"",
      "\"They went down the road by the cartload. There was a fort at the far end of it with eight hundred men in, and every man of them had a floor to sweep before he got his breakfast.\" He nods at the brooms. \"That was the order. So many gross, spring and back end.\"",
      "\"Then it was seven hundred men. Then it was five. They never wrote to say so. The order came up a bit smaller every year, and you could work it out from that, if you could do sums.\"",
      "\"The squires couldn't do sums, or they said they couldn't. They went on cutting the same as ever. What the carts didn't take was put up there to wait.\"",
      "\"One spring there wasn't an order. They bound that year's anyway. Then they came in here one by one, and hung their knives up, and went to see if anybody anywhere else had a floor.\"",
      "The keeper runs a finger along the hatch and looks at the end of it. \"I had one down to see if they were still any good,\" he says. \"They're very good. I've had to keep finding things to sweep.\"",
    ],
  },
  "the-carriage-house": {
    room: "The old harness room at the back of the carriage house, warm and close, with pegs the whole way round it at the height of a horse's collar. The keeper's hatch is shut in the far wall; a bench runs under it, and the fire keeps its coals. The one carriage is on the other side of the door, and past it the path, and past that the lake.",
    about: [
      "Something creaks on the other side of the door, slowly, the way a carriage does when somebody in it turns over.",
      "The pegs go all the way round the wall, and there is one strap left on them, with no buckle.",
      "A brass lamp off a carriage stands on the sill. Somebody keeps it polished.",
      "The bench has a buttoned leather seat on it that was made for something with wheels.",
      "There is still a smell of horse in here, and there is no horse.",
      "Six brass numbers are screwed to the wall over six hooks. Nothing hangs from any of them but the fourth, which has the keeper's hat.",
    ],
    tells: [
      "\"Six carriages,\" says the keeper. \"That's what it was built for. Six, and the horses round the back, and somebody to hold the door.\"",
      "\"They came to look at the lake. That was all they came for. They had it written down in a little book where you were meant to stand, and they went and stood there, and said that it was very fine.\"",
      "\"Then they had their dinner out of a basket, and got back in, and went home. Some of them never touched the water. I don't say that they were wrong.\"",
      "\"There were birches put in for them to walk between, and a bench to sit on, and some pink gravel, fetched from I don't know where. The lake did nothing about any of it. It was just as big as it had been before.\"",
      "\"It went out of fashion. There was a waterfall somewhere. One summer it was four carriages, and the one after it was two, and the boy who held the door went off to hold another one.\"",
      "\"That one out there broke a wheel on the steep. The gentleman said that he'd walk on and send for it. He left his gloves on the seat.\" The keeper puts his own hand flat on the shelf and looks at it. \"The other three wheels went one at a time. People have carts.\"",
      "\"Somebody sleeps in it. I've never asked who, and they've never said. The blinds go down and the blinds go up. I put a bowl on the step, and I get the bowl back.\"",
      "\"They nailed the big doors up to keep the weather out, and left the one leaf.\" The keeper shrugs. \"So it's a fine carriage, and there's no way left to get it out. It seems to suit everybody.\"",
    ],
  },
  "the-bridge-house": {
    room: "The toll-keeper's own room, warm and close, with one small window set so that whoever sat at the table could see the whole of the road. The keeper's hatch is shut in the far wall; a bench runs under it, and the fire keeps its coals. The river is on the other side of the door and down the bank, and you can hear it from every part of the room.",
    about: [
      "The river goes on saying the same thing outside, at the bottom of the bank.",
      "An iron money-box is let into the floor by the hearth. The lid is up, and there is a mouse's bed in it.",
      "A long pole with a red end leans in the corner, and has been used to dry socks on.",
      "The table by the window has a slot cut in it, just the width of a penny, worn by nothing.",
      "There is sand on the floor, very fine and nearly white, and there is more of it than there was.",
      "A bell on a spring hangs over the door, for waking somebody up to take a toll. It does not ring when the door opens.",
    ],
    tells: [
      "\"You'll have seen the board,\" says the keeper. \"Everybody reads the board. Then they feel in their pockets.\" He shakes his head. \"Put it away.\"",
      "\"They built the house first. That was the mistake. There was a man who was going to have the tolls, and he wanted to be warm while he waited, so he had the house up before there was one stone in the river.\"",
      "\"He had the board painted as well. He thought of everything. Foot passengers, and carts, and coffins, and what you'd pay with a pig. He'd sit at that window and practise.\"",
      "\"Then it came out who was paying for the bridge. The town on the hill put in the money, and the one below it did the work, and neither of them had it in mind to pay twice. They cut it into the stone. PAID FOR, it says. He could read it from here.\"",
      "\"So he never took a penny. Not one. They went by that window for years, with their carts and their pigs, and some of them waved.\"",
      "\"He put the bar on its pin every morning and took it off again every night. He said that there might be a change in the arrangements.\" The keeper looks at the corner, where it is leaning. \"I took it down myself. It was in the way of the coal.\"",
      "\"There have been men down there since with a hand out, and a hook in it, and no board at all. I think about that. This one only wanted to be asked in out of the rain.\"",
      "\"Nobody ever told him to go. He got old at that table. People took to knocking, wanting a bed for the night, and he would look at the board, and say that there was nothing on it about that.\" The keeper almost smiles. \"So it was free.\"",
    ],
  },
};
/** Said in Unthank's own kitchen and nowhere else: the market through the shutter, and the street. */
const IN_TOWN = ["comes through the shutter", "There is only the street"];
/** What is said of something going on, as it can be said at this gate. */
export const saidAt = (gate: string, lines: string[]): string[] => GATE_HOUSES[gate] ? lines.filter((l) => !IN_TOWN.some((x) => l.includes(x))) : lines;
