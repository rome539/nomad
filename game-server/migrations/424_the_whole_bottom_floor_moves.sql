-- THE WHOLE BOTTOM FLOOR MOVES (2026-12-02).
--
-- The rooms of the bottom floor trade squares at each stone shift (cave-shift
-- THE ROOMS MOVE). At first only the rooms whose words named no way could move;
-- now every room but the three with a way off the floor does. A move slides a
-- room and never turns it, so its own bearings stay (skulls facing west, water
-- running west), but no room's words may place it on the floor, name a
-- neighbour, or say where its doorways go. These are those rooms' words, matching
-- regions/the-cave-3.rooms; their close looks are in detail.ts. The eleven
-- rooms named for a way are renamed for what is in them (ids unchanged; the
-- cave pictures keyed by name follow in public.ts CAVE_ROOM_PLATE).

UPDATE rooms SET description = 'Here the floor is clean and bare: great flat stones, each the size of a door, fitted so close you could not get a knife between them, and the cold air coming up through the joints regardless. The faint light comes off them evenly from no point you can find. Your steps are very loud.' WHERE id = 'the-first-flags';
UPDATE rooms SET description = 'A straight way of dressed stone, and the cold is worse here, the air coming up through the joints of the floor so steadily that it blows the dust along the stone in long lines, all toward the north. The faint light of the stone shows the dust moving.' WHERE id = 'the-cold-road';
UPDATE rooms SET description = 'A square hall of dressed stone with a high flat roof, the corners of it square and true. The stone gives its faint grey light from every face, floor and walls and roof alike, so there are no shadows at all, not even yours.' WHERE id = 'the-cross-hall';
UPDATE rooms SET description = 'The floor here is laid in long flags running the length of the way, and down the middle of them a track has been worn into the stone, shallow and smooth, by something that went this way more times than anyone could count.' WHERE id = 'the-long-flags';
UPDATE rooms SET description = 'The way is clean here, the light even, the flags level. Fallen stones have been moved to the walls on both sides and set down there in a row, carefully, all the same way, by something that did not use its hands.' WHERE id = 'the-cleared-way';
UPDATE rooms SET description = 'A straight way runs on under its faint light, and the walls on both sides are cut with shallow niches at the height of your chest, empty, square, every one the same, a long row of them going away into the dark both ways.' WHERE id = 'the-south-road';
UPDATE rooms SET description = 'A way where the dressed roof has a ragged hole broken through it and a rope hangs down out of the hole. Water has come down through it once and spread a skin of silt over the flags, and the stone''s light comes up dull through the silt.' WHERE id = 'the-near-sink';
UPDATE rooms SET description = 'A square doorway in a wall of dressed stone, its lintel a single stone, its jambs fitted to it without mortar. There is no door in it and no mark of a hinge. It was made to be walked through.' WHERE id = 'the-west-door';
UPDATE rooms SET description = 'A way held up by square pillars of dressed stone, two and two, the roof flat on them, the faint light coming off every face. The pillars are worn at the height of your hip, all on the same side, smooth, as if a great many hands had touched them going by.' WHERE id = 'the-pillared-way';
UPDATE rooms SET description = 'Three broad steps, each a single stone, worn hollow in the middle. The air coming down them is colder than any at their foot, and it smells of nothing, and it does not stop.' WHERE id = 'the-north-steps';
UPDATE rooms SET description = 'A doorway with a lintel cut in a shallow curve, and on the curve, cut into the stone, a ring of nine small marks round one, the same nine round one that is cut all over this stone. The air through the doorway is very cold and it is all coming one way, out.' WHERE id = 'the-ring-door';
UPDATE rooms SET description = 'A long hall, its floor worn by the track down the middle of it, wide and shallow. Along the walls the stone is scraped, low down, in long scratches, and the scratches are fresh and pale against the old grey.' WHERE id = 'the-west-hall';
UPDATE rooms SET description = 'A hall of dressed stone with its walls scraped bare to a height above your head, the old grey surface gone, the stone under it pale and fresh. The track down the floor is deep here. It runs the length of the hall, and the cold along it is the worst yet.' WHERE id = 'the-pale-walls';
UPDATE rooms SET description = 'A doorway low and wide, much wider than a man needs, its jambs worn round at the height of your knee by something passing through it close against the stone on both sides at once. Its jambs are not grey: they are white, and the light off them is stronger.' WHERE id = 'the-sleepers-door';
UPDATE rooms SET description = 'A square pit in the floor, lined with dressed stone, going down into a dark that the stone''s light does not reach. The cold comes up out of it so hard it hurts. At the bottom of the light, the lining of the pit is scratched all over, from the inside.' WHERE id = 'the-cold-pit';
UPDATE rooms SET description = 'A narrow way, low, its floor worn into a groove by the same track that runs down the middle of the stone. Small bones lie in the groove, of grubbets and fish, and of something like a salamander, very large.' WHERE id = 'the-back-way';
UPDATE rooms SET description = 'The track down the floor is a groove here as deep as your shin, worn into the dressed stone, and you walk in it because there is nowhere else to walk. The walls are close and scraped pale on both sides. The groove smells of water.' WHERE id = 'the-groove';
UPDATE rooms SET description = 'Water has come into the dressed stone here and stands over the floor, black and still and cold, a hand deep, hiding the stone and its light, so the room is dark. The track goes in under the water and comes out the other side. Things move in the water, slowly.' WHERE id = 'the-black-water-hall';
UPDATE rooms SET description = 'The floor climbs here in long shallow steps of white stone, the light bright on them, and the steps are wet where something came up them out of water and went on, dragging.' WHERE id = 'the-pale-steps';
UPDATE rooms SET description = 'A wide square hall, its roof held up by four pillars. Old bones lie at the foot of the pillars in heaps, small dark bones of a people smaller than the holding''s, packed close in no order, and under the heaps the floor''s light shows through.' WHERE id = 'the-south-hall';
UPDATE rooms SET description = 'A square cell, its doorway narrow, its floor one single stone, the light coming up out of it white and even. In the middle of the stone there is a hand-mark, a palm and five fingers, sunk into the stone as if the stone had been soft once when a hand was laid on it. The hand is small.' WHERE id = 'the-south-cell';
UPDATE rooms SET description = 'A long hall, its walls lined with shallow niches at the height of your chest, every one empty, the light coming out of the backs of them. Something was kept in each. The dust in each has the clean square print of it, gone.' WHERE id = 'the-east-hall';
UPDATE rooms SET description = 'A hall of tall pillars, and here the pillars have been cut into at the height of a man''s shoulder, all of them, with pick-marks, as if someone had tried each pillar in turn to see what it was made of. They are made of stone all the way through.' WHERE id = 'the-pillared-east';
UPDATE rooms SET description = 'A straight way, plainer than the rest, the walls undressed in places, as if it were the back of something. The air moves along it northward and the light lies on it thin.' WHERE id = 'the-east-way';
UPDATE rooms SET description = 'A short road of dressed stone, dry, the light coming up clean out of it, its flags laid in a herringbone, each one fitted to the next so close that the herringbone is the only sign there are joints at all.' WHERE id = 'the-east-road';
UPDATE rooms SET description = 'Two broad steps go down here from one floor of dressed stone to another. On the top step someone has scratched a mark with a knife point: a ring, with a line through it. The scratch is new against the stone.' WHERE id = 'the-east-steps';
UPDATE rooms SET description = 'An arch opens in the wall of a straight way here, low and round-headed, the only curve in the wall for its whole length. Its keystone is cut with a ring of nine small marks round one. The floor under it is worn hollow by feet.' WHERE id = 'the-side-arch';

UPDATE rooms SET name = 'The Print Hall' WHERE id = 'the-east-hall';
UPDATE rooms SET name = 'The Herringbone' WHERE id = 'the-east-road';
UPDATE rooms SET name = 'The Plain Way' WHERE id = 'the-east-way';
UPDATE rooms SET name = 'The Struck Ring' WHERE id = 'the-east-steps';
UPDATE rooms SET name = 'The Tried Pillars' WHERE id = 'the-pillared-east';
UPDATE rooms SET name = 'The Three Steps' WHERE id = 'the-north-steps';
UPDATE rooms SET name = 'The Hand Cell' WHERE id = 'the-south-cell';
UPDATE rooms SET name = 'The Four Pillars' WHERE id = 'the-south-hall';
UPDATE rooms SET name = 'The Niched Road' WHERE id = 'the-south-road';
UPDATE rooms SET name = 'The Scratched Hall' WHERE id = 'the-west-hall';
UPDATE rooms SET name = 'The Square Door' WHERE id = 'the-west-door';
