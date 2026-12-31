-- 476: GODLEAVE'S STREETS ARE THE GROUND (2026-12-31). They were a floor up and on a sheet of their
-- own, though the great gate opens flat onto them. Now they are on the ground, inside the road that
-- goes round the town, and every floor over them is one lower. The road goes further down the west
-- side (four new rooms) and along the south, and meets the army's track at its end; the siege
-- ladder stands on it, right under its window. Some doors in
-- the streets face another way. The stair beside the great gate goes up into a room over the doors
-- (two new rooms) and down again behind them. Nothing else in the north has moved.
-- What scripts/build-rooms.mjs wrote from regions/goodleave-1 to -5 and the-north-road-2, less the
-- rooms of the road that did not change.

UPDATE rooms SET name = 'The Town Gate', description = 'The inside of the great gate. Both leaves are roped shut on this side as well, through the rings and round the bar, forty turns or more, and every turn was pulled tight. The bar would have held it without. There is nothing here to the west but the back of the doors. A stair comes down beside them from the room over the gate.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -11, map_y = -8, map_z = 0 WHERE id = 'the-town-gate';
DELETE FROM exits WHERE room_id = 'the-town-gate';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-town-gate', 'up', 'the-gate-loft', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-town-gate', 'south', 'the-gate-passage', NULL);

UPDATE rooms SET name = 'The Gate Passage', description = 'A vaulted passage as long as a street, with slots in the roof for dropping things on people. Handcarts are drawn up along one wall with their loads still on, sheeted down. They came to the gate on the wrong day, and waited in case it was only the day.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -11, map_y = -7, map_z = 0 WHERE id = 'the-gate-passage';
DELETE FROM exits WHERE room_id = 'the-gate-passage';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-gate-passage', 'north', 'the-town-gate', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-gate-passage', 'east', 'the-porters-arch', NULL);

UPDATE rooms SET name = 'The Porter''s Arch', description = 'A low arch with the porter''s window in the side of it. A ledger is open on the sill. Every cart is entered, and what it carried, and whether it came in or went out, line after line, and the last line says NONE.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -10, map_y = -7, map_z = 0 WHERE id = 'the-porters-arch';
DELETE FROM exits WHERE room_id = 'the-porters-arch';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-porters-arch', 'west', 'the-gate-passage', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-porters-arch', 'east', 'the-crouching-arch', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-porters-arch', 'north', 'the-winch-room', NULL);

UPDATE rooms SET name = 'The Crouching Arch', description = 'The arch here has settled under the weight of everything built on top of it, and has to be ducked. It is black with lamp smoke. Timbers have been wedged under the crown, and wedges under the timbers, and there is fresh dust below them.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -9, map_y = -7, map_z = 0 WHERE id = 'the-crouching-arch';
DELETE FROM exits WHERE room_id = 'the-crouching-arch';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-crouching-arch', 'west', 'the-porters-arch', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-crouching-arch', 'east', 'the-inner-gate', NULL);

UPDATE rooms SET name = 'The Inner Gate', description = 'The gate passage lets out here into the town. The street runs east, broad and paved, with a ceiling, and west is the way back to the great gate. There are floor joists where the sky should be, and other people''s houses standing on them.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -8, map_y = -7, map_z = 0 WHERE id = 'the-inner-gate';
DELETE FROM exits WHERE room_id = 'the-inner-gate';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-inner-gate', 'west', 'the-crouching-arch', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-inner-gate', 'east', 'the-high-street', NULL);

UPDATE rooms SET name = 'The High Street', description = 'The main street of the old town. The house fronts go up two storeys on either side and then stop at a roof of beams that was not built with them. Lamp chains hang all down the middle. It is as wide and as still as a church.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -7, map_y = -7, map_z = 0 WHERE id = 'the-high-street';
DELETE FROM exits WHERE room_id = 'the-high-street';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-high-street', 'west', 'the-inner-gate', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-high-street', 'east', 'the-tanners-turn', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-high-street', 'north', 'the-sleepers-row', NULL);

UPDATE rooms SET name = 'The Tanners'' Turn', description = 'A lane goes off south between two shops, narrow and sloping. The corner post is carved with a hide stretched on a frame. All the doors on the street have cord wound round their handles, in and out, from one house to the next like stitching.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -6, map_y = -7, map_z = 0 WHERE id = 'the-tanners-turn';
DELETE FROM exits WHERE room_id = 'the-tanners-turn';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-tanners-turn', 'west', 'the-high-street', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-tanners-turn', 'east', 'the-shuttered-row', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-tanners-turn', 'south', 'the-short-steps', NULL);

UPDATE rooms SET name = 'The Shuttered Row', description = 'Eight houses with eight pairs of shutters, closed and barred and painted over at the join. On each door there is a number in white, not the number of the house. The lowest is one. The highest is eleven.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -5, map_y = -7, map_z = 0 WHERE id = 'the-shuttered-row';
DELETE FROM exits WHERE room_id = 'the-shuttered-row';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-shuttered-row', 'west', 'the-tanners-turn', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-shuttered-row', 'north', 'the-north-passage', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-shuttered-row', 'south', 'the-market-foot', NULL);

UPDATE rooms SET name = 'The Market Foot', description = 'The bottom of the old way up to the market. Barrows have been left here in a row with chocks at the wheels. The paving is thick with the droppings of candles, hundreds of them, in a trail leading to the stair.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -5, map_y = -6, map_z = 0 WHERE id = 'the-market-foot';
DELETE FROM exits WHERE room_id = 'the-market-foot';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-market-foot', 'west', 'the-short-steps', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-market-foot', 'east', 'the-market-stair', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-market-foot', 'north', 'the-shuttered-row', NULL);

UPDATE rooms SET name = 'The Market Stair', description = 'Broad stone stairs go up as far as the roof of the street, and stop there under new planks, nailed down from above with nails as long as a hand. They were an outside stair, once, and there is a drain at the foot of them for rain. Every step is worn, and worn most at the edges, where people keep to the wall.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -4, map_y = -6, map_z = 0 WHERE id = 'the-market-stair';
DELETE FROM exits WHERE room_id = 'the-market-stair';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-market-stair', 'west', 'the-market-foot', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-market-stair', 'south', 'the-lamp-brackets', NULL);

UPDATE rooms SET name = 'The Lamp Brackets', description = 'Iron brackets stand out from the walls on both sides, a lamp to every one, and every lamp is clean and trimmed and empty. An oil can sits under the last on the left. It has been turned upside down to drain.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -4, map_y = -5, map_z = 0 WHERE id = 'the-lamp-brackets';
DELETE FROM exits WHERE room_id = 'the-lamp-brackets';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-lamp-brackets', 'west', 'the-chained-shop', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-lamp-brackets', 'north', 'the-market-stair', NULL);

UPDATE rooms SET name = 'The Chained Shop', description = 'A shopfront with a chain across it, and behind the chain a counter, a pair of scales, and shelves to the ceiling. Everything in it is wrapped in paper and labelled. A card in the window gives the price of bread, crossed out, crossed out, crossed out.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -5, map_y = -5, map_z = 0 WHERE id = 'the-chained-shop';
DELETE FROM exits WHERE room_id = 'the-chained-shop';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-chained-shop', 'east', 'the-lamp-brackets', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-chained-shop', 'south', 'the-squeezed-shops', NULL);

UPDATE rooms SET name = 'The Squeezed Shops', description = 'New walls were built out into the street here to hold up what is overhead, and the shops have been left a slit apiece to do business through. A stout man would have had to send in his order. The street scrapes past, west.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -5, map_y = -4, map_z = 0 WHERE id = 'the-squeezed-shops';
DELETE FROM exits WHERE room_id = 'the-squeezed-shops';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-squeezed-shops', 'west', 'the-ladder-turn', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-squeezed-shops', 'north', 'the-chained-shop', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-squeezed-shops', 'south', 'the-blind-end', NULL);

UPDATE rooms SET name = 'The Ladder Turn', description = 'The east street and the cooper''s lane meet here, and there is a draught. It is very slight and comes from the north, with a little chalk dust in it. All the cobwebs lean one way.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -6, map_y = -4, map_z = 0 WHERE id = 'the-ladder-turn';
DELETE FROM exits WHERE room_id = 'the-ladder-turn';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-ladder-turn', 'east', 'the-squeezed-shops', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-ladder-turn', 'north', 'the-coopers-door', NULL);

UPDATE rooms SET name = 'The Blind End', description = 'The street ends at a wall of other people''s cellars. Benches have been set along it, facing the stones, in rows. A good many people could sit down here together with nothing in front of them. There are hats on some of the pegs.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -5, map_y = -3, map_z = 0 WHERE id = 'the-blind-end';
DELETE FROM exits WHERE room_id = 'the-blind-end';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-blind-end', 'north', 'the-squeezed-shops', NULL);

UPDATE rooms SET name = 'The Cooper''s Door', description = 'The first of the cooper''s yards, going west. Staves are stacked to the ceiling with a gangway left. The door has a barrel for a porch, and the cord that ties it shut goes twice round the barrel.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -6, map_y = -5, map_z = 0 WHERE id = 'the-coopers-door';
DELETE FROM exits WHERE room_id = 'the-coopers-door';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-coopers-door', 'south', 'the-ladder-turn', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-coopers-door', 'west', 'the-crooked-stair', NULL);

UPDATE rooms SET name = 'The Crooked Stair', description = 'A wooden stair goes up through a hole knocked in the ceiling, twisting to miss a beam. It was put in by somebody who only had short pieces. Below it is a cupboard, tied shut, that leans outward a little, as if something were resting on the door.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -7, map_y = -5, map_z = 0 WHERE id = 'the-crooked-stair';
DELETE FROM exits WHERE room_id = 'the-crooked-stair';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-crooked-stair', 'west', 'the-coopers-row', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-crooked-stair', 'east', 'the-coopers-door', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-crooked-stair', 'up', 'the-coopers-stair', NULL);

UPDATE rooms SET name = 'The Cooper''s Row', description = 'Workshops on one side, a row of doors on the other. Hoops hang on every nail. The barrels are all full and bunged, and marked with one word, the same on every one, and the word is WAIT.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -8, map_y = -5, map_z = 0 WHERE id = 'the-coopers-row';
DELETE FROM exits WHERE room_id = 'the-coopers-row';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-coopers-row', 'east', 'the-crooked-stair', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-coopers-row', 'south', 'the-lanes-meeting', NULL);

UPDATE rooms SET name = 'The Lanes'' Meeting', description = 'Two lanes meet under a single great post that is holding up more than it should. It has been wrapped in rope from top to bottom to stop it splitting. The lane west is the poorer one. East there is a draught.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -8, map_y = -4, map_z = 0 WHERE id = 'the-lanes-meeting';
DELETE FROM exits WHERE room_id = 'the-lanes-meeting';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-lanes-meeting', 'west', 'the-pinch-lane', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-lanes-meeting', 'east', 'the-wall-lane', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-lanes-meeting', 'north', 'the-coopers-row', NULL);

UPDATE rooms SET name = 'The Wall Lane', description = 'The lane runs down along the back of the town wall, tight as a drain, with house doors on one side and huge damp stones on the other. The stones have been written on in chalk, sums, long ones, each getting smaller toward the end.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -7, map_y = -4, map_z = 0 WHERE id = 'the-wall-lane';
DELETE FROM exits WHERE room_id = 'the-wall-lane';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-wall-lane', 'west', 'the-lanes-meeting', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-wall-lane', 'south', 'the-ladder-window', NULL);

UPDATE rooms SET name = 'The Ladder Window', description = 'A window in the town wall, with its shutters stove in and the spiked top of a ladder resting on the sill. The hill comes up behind the wall, and what is a ladder''s height from outside is level with the lane in here. The room has been turned over. Whoever came in by the window went no further than this; there is a helmet on the floor, and the marks of heels.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -7, map_y = -3, map_z = 0 WHERE id = 'the-ladder-window';
DELETE FROM exits WHERE room_id = 'the-ladder-window';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-ladder-window', 'north', 'the-wall-lane', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-ladder-window', 'down', 'the-ladder-wall', NULL);

UPDATE rooms SET name = 'The Pinch Lane', description = 'The poor end of the town. The lane is hardly a door wide and there are doors on both sides, so no two neighbours could have come out at once. Pots have been hung from the beams to catch drips, and the pots have grown fur.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -9, map_y = -4, map_z = 0 WHERE id = 'the-pinch-lane';
DELETE FROM exits WHERE room_id = 'the-pinch-lane';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-pinch-lane', 'east', 'the-lanes-meeting', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-pinch-lane', 'south', 'the-leaning-fronts', NULL);

UPDATE rooms SET name = 'The Leaning Fronts', description = 'The house fronts have tilted across the lane till their top windows touch. Somebody has nailed them together. Things were passed across between those windows; there is a basket on a string up there, still halfway.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -9, map_y = -3, map_z = 0 WHERE id = 'the-leaning-fronts';
DELETE FROM exits WHERE room_id = 'the-leaning-fronts';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-leaning-fronts', 'west', 'the-corded-doors', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-leaning-fronts', 'north', 'the-pinch-lane', NULL);

UPDATE rooms SET name = 'The Corded Doors', description = 'Six doors in a row all tied with one long cord, in and out of the handles, finished with a knot as big as a fist and sealed with wax. The knots are on this side. From under the last door comes a strip of cloth, worked through from within as far as it would go.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -10, map_y = -3, map_z = 0 WHERE id = 'the-corded-doors';
DELETE FROM exits WHERE room_id = 'the-corded-doors';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-corded-doors', 'east', 'the-leaning-fronts', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-corded-doors', 'north', 'the-poors-row', NULL);

UPDATE rooms SET name = 'The Poor''s Row', description = 'One long low house divided by curtains into twenty. Each share has a bed, a shelf, and a hook. The beds are made. The floor has been swept toward the door by someone going backward, and there are no footprints on it at all.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -10, map_y = -4, map_z = 0 WHERE id = 'the-poors-row';
DELETE FROM exits WHERE room_id = 'the-poors-row';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-poors-row', 'north', 'the-dripping-arch', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-poors-row', 'south', 'the-corded-doors', NULL);

UPDATE rooms SET name = 'The Dripping Arch', description = 'Water comes through the ceiling here and has been doing it a good while. There is a spike of white stone as long as a finger under each drip. A butt has been stood to catch it, full and clear, with pale mushrooms coming up round its foot.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -10, map_y = -5, map_z = 0 WHERE id = 'the-dripping-arch';
DELETE FROM exits WHERE room_id = 'the-dripping-arch';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-dripping-arch', 'south', 'the-poors-row', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-dripping-arch', 'north', 'the-wash-house', NULL);

UPDATE rooms SET name = 'The Wash House', description = 'Stone troughs in the floor, brimming with cold still water, and a drain that has forgotten its work. A single sheet is folded over the rail. Lichen has crept up the walls in rounds the colour of plates.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -10, map_y = -6, map_z = 0 WHERE id = 'the-wash-house';
DELETE FROM exits WHERE room_id = 'the-wash-house';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-wash-house', 'east', 'the-back-stair', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-wash-house', 'south', 'the-dripping-arch', NULL);

UPDATE rooms SET name = 'The Back Stair', description = 'The back stair to the church tower, so steep that there is a rope instead of a rail. A few steps up it has been filled to the roof with rubble. The rope is black with hands. There is a shelf at the bottom where a lantern should be, and a neat small pile of shoes.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -9, map_y = -6, map_z = 0 WHERE id = 'the-back-stair';
DELETE FROM exits WHERE room_id = 'the-back-stair';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-back-stair', 'east', 'the-tanners-hole', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-back-stair', 'west', 'the-wash-house', NULL);

UPDATE rooms SET name = 'The Tanner''s Hole', description = 'The pits where the hides lay have been boarded over and lived on. One board is up. It is dark under there and there is still liquor in it, and it smells of oak, and of something that has been in it far too long.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -8, map_y = -6, map_z = 0 WHERE id = 'the-tanners-hole';
DELETE FROM exits WHERE room_id = 'the-tanners-hole';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-tanners-hole', 'west', 'the-back-stair', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-tanners-hole', 'east', 'the-hide-room', NULL);

UPDATE rooms SET name = 'The Hide Room', description = 'Hides hang from the ceiling in rows, stiff as doors. They have to be pushed between. They swing, and knock against one another, and take some time to stop. Not everything hanging at the back is a hide.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -7, map_y = -6, map_z = 0 WHERE id = 'the-hide-room';
DELETE FROM exits WHERE room_id = 'the-hide-room';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-hide-room', 'east', 'the-short-steps', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-hide-room', 'west', 'the-tanners-hole', NULL);

UPDATE rooms SET name = 'The Short Steps', description = 'A few steps up out of the tanners'' lane to the street, each shorter than it ought to be. They were made that way so that anyone running down them in the dark would fall. There is a brown mark on the wall where that has worked.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -6, map_y = -6, map_z = 0 WHERE id = 'the-short-steps';
DELETE FROM exits WHERE room_id = 'the-short-steps';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-short-steps', 'east', 'the-market-foot', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-short-steps', 'north', 'the-tanners-turn', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-short-steps', 'west', 'the-hide-room', NULL);

UPDATE rooms SET name = 'The North Passage', description = 'A passage goes in north under the houses. Here the ceiling was too low to be of any use and got filled up with rubbish, and the rubbish has come through. There are toys in it, and spoons, and a very great many keys.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -5, map_y = -8, map_z = 0 WHERE id = 'the-north-passage';
DELETE FROM exits WHERE room_id = 'the-north-passage';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-north-passage', 'north', 'the-bakers-oven', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-north-passage', 'south', 'the-shuttered-row', NULL);

UPDATE rooms SET name = 'The Baker''s Oven', description = 'The town oven, as big as a cottage, with its iron door standing open. The ash was raked out, and a batch was put in and never fired. The loaves are there in rows, grey, each with a cross cut in the top.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -5, map_y = -9, map_z = 0 WHERE id = 'the-bakers-oven';
DELETE FROM exits WHERE room_id = 'the-bakers-oven';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-bakers-oven', 'north', 'the-flour-room', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-bakers-oven', 'south', 'the-north-passage', NULL);

UPDATE rooms SET name = 'The Flour Room', description = 'Bins stand along the walls with their lids off, scraped to the wood. The scrapings were collected in a bowl and there is a spoon in it. Fine white dust lies on every ledge, and the marks of fingers that have been drawn along it.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -5, map_y = -10, map_z = 0 WHERE id = 'the-flour-room';
DELETE FROM exits WHERE room_id = 'the-flour-room';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-flour-room', 'west', 'the-wall-corner', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-flour-room', 'south', 'the-bakers-oven', NULL);

UPDATE rooms SET name = 'The Wall Corner', description = 'The passage comes up against the north wall of the town and turns beside it. Straw has been packed into every arrow loop. Pull it out and there would be the downs, if anyone had wanted that. They used a good deal of straw.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -6, map_y = -10, map_z = 0 WHERE id = 'the-wall-corner';
DELETE FROM exits WHERE room_id = 'the-wall-corner';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-wall-corner', 'east', 'the-flour-room', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-wall-corner', 'south', 'the-wall-houses', NULL);

UPDATE rooms SET name = 'The Wall Houses', description = 'Houses built right against the wall, one room each and one door. All the beds are along the inner side. The people who lived here had moved everything as far as it would go from the outside of the town.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -6, map_y = -9, map_z = 0 WHERE id = 'the-wall-houses';
DELETE FROM exits WHERE room_id = 'the-wall-houses';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-wall-houses', 'north', 'the-wall-corner', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-wall-houses', 'south', 'the-long-room', NULL);

UPDATE rooms SET name = 'The Long Room', description = 'A long bare room with a table down the length of it, laid for forty. There is a plate at every place, and on every plate a small square of something dry. At the head of the table the chair has arms, and has been pushed neatly in.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -6, map_y = -8, map_z = 0 WHERE id = 'the-long-room';
DELETE FROM exits WHERE room_id = 'the-long-room';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-long-room', 'west', 'the-sleepers-row', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-long-room', 'north', 'the-wall-houses', NULL);

UPDATE rooms SET name = 'The Sleepers'' Row', description = 'Beds, foot to foot, in two lines, with a way between, and nobody in any of them. The people who had them have been put down on the floor. The dust lies thick over them, and even, and grey. It is not quite so even everywhere.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -7, map_y = -8, map_z = 0 WHERE id = 'the-sleepers-row';
DELETE FROM exits WHERE room_id = 'the-sleepers-row';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-sleepers-row', 'west', 'the-weavers-room', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-sleepers-row', 'east', 'the-long-room', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-sleepers-row', 'south', 'the-high-street', NULL);

UPDATE rooms SET name = 'The Weaver''s Room', description = 'Four looms, with a web on each, and all four of them are weaving the same thing: a plain white strip, very long, no wider than two hands. It is folded in heaps on the floor. There is enough of it to go round everyone in the street.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -8, map_y = -8, map_z = 0 WHERE id = 'the-weavers-room';
DELETE FROM exits WHERE room_id = 'the-weavers-room';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-weavers-room', 'east', 'the-sleepers-row', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-weavers-room', 'north', 'the-broken-loom', NULL);

UPDATE rooms SET name = 'The Broken Loom', description = 'A loom that somebody has gone at with an axe. The pieces are kicked about. On the wall above it there are words done in charcoal and rubbed off with a wet cloth, and what is left could be LET or it could be LEFT.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -8, map_y = -9, map_z = 0 WHERE id = 'the-broken-loom';
DELETE FROM exits WHERE room_id = 'the-broken-loom';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-broken-loom', 'north', 'the-bricked-window', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-broken-loom', 'south', 'the-weavers-room', NULL);

UPDATE rooms SET name = 'The Bricked Window', description = 'A fine wide window, bricked up from inside. The bricks were laid by someone who had never laid one before, and laid them very fast. A curtain has been hung across it afterward, on rings, with a tie to keep it back.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -8, map_y = -10, map_z = 0 WHERE id = 'the-bricked-window';
DELETE FROM exits WHERE room_id = 'the-bricked-window';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-bricked-window', 'west', 'the-corner-tower', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-bricked-window', 'south', 'the-broken-loom', NULL);

UPDATE rooms SET name = 'The Corner Tower', description = 'The ground floor of a corner tower, round, with a stair that has been sawn off above head height. Up there in the dark is the underside of a trapdoor. A bucket hangs down on a rope from it to exactly where it could be reached.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -9, map_y = -10, map_z = 0 WHERE id = 'the-corner-tower';
DELETE FROM exits WHERE room_id = 'the-corner-tower';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-corner-tower', 'east', 'the-bricked-window', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-corner-tower', 'south', 'the-guard-room', NULL);

UPDATE rooms SET name = 'The Guard Room', description = 'Pikes in a rack, oiled, not one of them missing. The watch list is on the wall with a name against every hour of the day and night for a month to come. A fire was laid in the grate, with kindling, and paper, and a little coal on top.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -9, map_y = -9, map_z = 0 WHERE id = 'the-guard-room';
DELETE FROM exits WHERE room_id = 'the-guard-room';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-guard-room', 'west', 'the-arrow-slits', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-guard-room', 'north', 'the-corner-tower', NULL);

UPDATE rooms SET name = 'The Arrow Slits', description = 'A gallery along the wall with a slit every few steps. The slits have been stopped with rag, all but one. At that one the floor is worn, and a stool has been drawn up, and the sill is covered with scratches in bundles of five.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -10, map_y = -9, map_z = 0 WHERE id = 'the-arrow-slits';
DELETE FROM exits WHERE room_id = 'the-arrow-slits';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-arrow-slits', 'east', 'the-guard-room', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-arrow-slits', 'south', 'the-winch-room', NULL);

UPDATE rooms SET name = 'The Winch Room', description = 'The winding gear for the town gate, a drum as wide as a cart with its chain wound tight. The handles have been taken off. They are not in the room. There is a rope tied round the drum besides, and a chair against it, in case.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -10, map_y = -8, map_z = 0 WHERE id = 'the-winch-room';
DELETE FROM exits WHERE room_id = 'the-winch-room';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-winch-room', 'north', 'the-arrow-slits', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-winch-room', 'south', 'the-porters-arch', NULL);

UPDATE rooms SET name = 'The North Stalls', description = 'Market stalls stand in a line with striped awnings up, though no weather has got in here since they roofed it. The goods are gone and the price tickets are not. A stuffed bird sits on one counter, for company or for luck.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -7, map_y = -9, map_z = 1 WHERE id = 'the-north-stalls';
DELETE FROM exits WHERE room_id = 'the-north-stalls';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-north-stalls', 'east', 'the-stairhead', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-north-stalls', 'south', 'the-corn-side', NULL);

UPDATE rooms SET name = 'The Stairhead', description = 'The stair from the street came up into the market square here, and has been planked over and the planks nailed. The square was in the open, long ago; there are still iron rings in the floor for tethering, and a gutter all round. Now it is a hall, held up on the backs of the houses below.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -6, map_y = -9, map_z = 1 WHERE id = 'the-stairhead';
DELETE FROM exits WHERE room_id = 'the-stairhead';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-stairhead', 'west', 'the-north-stalls', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-stairhead', 'east', 'the-charter-stone', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-stairhead', 'south', 'the-market-cross', NULL);

UPDATE rooms SET name = 'The Charter Stone', description = 'A tall slab is let into the floor, lettered from top to bottom and gilded. It grants the town leave: to build, to wall, to hold a market, to keep out whom it would. The last line has been touched so often that the gold is gone from it. Over it a rope hangs down through a trap in the ceiling, where sacks were let down from the hoist.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -5, map_y = -9, map_z = 1 WHERE id = 'the-charter-stone';
DELETE FROM exits WHERE room_id = 'the-charter-stone';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-charter-stone', 'west', 'the-stairhead', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-charter-stone', 'south', 'the-weighing-beam', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-charter-stone', 'up', 'the-sack-loft', NULL);

UPDATE rooms SET name = 'The Corn Side', description = 'Corn was sold on this side, and there are stone measures built into the wall, a peck, a bushel, each with a slot to strike it level. Someone has slept in the biggest. Westward, the doors of the church stand open.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -7, map_y = -8, map_z = 1 WHERE id = 'the-corn-side';
DELETE FROM exits WHERE room_id = 'the-corn-side';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-corn-side', 'west', 'the-church-door', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-corn-side', 'east', 'the-market-cross', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-corn-side', 'north', 'the-north-stalls', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-corn-side', 'south', 'the-loft-stair', NULL);

UPDATE rooms SET name = 'The Market Cross', description = 'Steps go up on all four sides to a stone cross with a little roof. The notices on it are pinned one over another as thick as a book. The top one is very short. It is signed by the Alderman, and says that the town is closed.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -6, map_y = -8, map_z = 1 WHERE id = 'the-market-cross';
DELETE FROM exits WHERE room_id = 'the-market-cross';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-market-cross', 'west', 'the-corn-side', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-market-cross', 'east', 'the-weighing-beam', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-market-cross', 'north', 'the-stairhead', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-market-cross', 'south', 'the-butter-side', NULL);

UPDATE rooms SET name = 'The Weighing Beam', description = 'A great wooden beam hangs from the ceiling with a pan at either end big enough to stand in. It was for wool. It is quite level, and so nicely balanced that a breath will move it, and it is moving a little now.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -5, map_y = -8, map_z = 1 WHERE id = 'the-weighing-beam';
DELETE FROM exits WHERE room_id = 'the-weighing-beam';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-weighing-beam', 'west', 'the-market-cross', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-weighing-beam', 'north', 'the-charter-stone', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-weighing-beam', 'south', 'the-empty-stalls', NULL);

UPDATE rooms SET name = 'The Loft Stair', description = 'A ladder-stair at the corner of the square goes up to a trap that has been nailed shut from above. It has a gate at the bottom, corded, and the cord has been cut and tied again so many times that it is mostly knots.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -7, map_y = -7, map_z = 1 WHERE id = 'the-loft-stair';
DELETE FROM exits WHERE room_id = 'the-loft-stair';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-loft-stair', 'east', 'the-butter-side', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-loft-stair', 'north', 'the-corn-side', NULL);

UPDATE rooms SET name = 'The Butter Side', description = 'Slate shelves, cool and clean and bare. Here is where the women sat. There is a row of low stools under the slate, and a pair of clogs beneath each stool, set side by side with the toes pointing out.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -6, map_y = -7, map_z = 1 WHERE id = 'the-butter-side';
DELETE FROM exits WHERE room_id = 'the-butter-side';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-butter-side', 'west', 'the-loft-stair', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-butter-side', 'east', 'the-empty-stalls', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-butter-side', 'north', 'the-market-cross', NULL);

UPDATE rooms SET name = 'The Empty Stalls', description = 'The stalls here have been stripped of their boards and awnings, and stand like a row of bedsteads. The boards were wanted for something. By the marks on the floor they were dragged off to the south, all in one evening.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -5, map_y = -7, map_z = 1 WHERE id = 'the-empty-stalls';
DELETE FROM exits WHERE room_id = 'the-empty-stalls';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-empty-stalls', 'west', 'the-butter-side', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-empty-stalls', 'north', 'the-weighing-beam', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-empty-stalls', 'south', 'the-arcade', NULL);

UPDATE rooms SET name = 'The Arcade', description = 'A covered walk with stone arches, along what used to be the side of the square. The boards went here. Every arch is filled in from top to bottom with planking, and there is one small square hole in each at the height of a face.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -5, map_y = -6, map_z = 1 WHERE id = 'the-arcade';
DELETE FROM exits WHERE room_id = 'the-arcade';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-arcade', 'north', 'the-empty-stalls', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-arcade', 'south', 'the-notice-wall', NULL);

UPDATE rooms SET name = 'The Notice Wall', description = 'Boards are nailed up here to say who is wanted for what. Water carriers. Bearers. A strong man, two strong men. Six strong men. A ladder beside them goes up to a hole in the ceiling that has been boarded over, and a passage runs back west.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -5, map_y = -5, map_z = 1 WHERE id = 'the-notice-wall';
DELETE FROM exits WHERE room_id = 'the-notice-wall';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-notice-wall', 'west', 'the-coopers-stair', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-notice-wall', 'north', 'the-arcade', NULL);

UPDATE rooms SET name = 'The Cooper''s Stair', description = 'The head of the crooked stair from the cooper''s lane. It comes up behind a stall, in a sort of cupboard, where nobody would look. A string has been stretched across at ankle height with a spoon and a cup on it.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -6, map_y = -5, map_z = 1 WHERE id = 'the-coopers-stair';
DELETE FROM exits WHERE room_id = 'the-coopers-stair';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-coopers-stair', 'east', 'the-notice-wall', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-coopers-stair', 'down', 'the-crooked-stair', NULL);

UPDATE rooms SET name = 'The Church Door', description = 'The west side of the market was the church''s front. The doors are open, and tied open. Inside, the houses have been built up so close around it that there are bedroom walls where its windows were, and a cat door in one of them.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -8, map_y = -8, map_z = 1 WHERE id = 'the-church-door';
DELETE FROM exits WHERE room_id = 'the-church-door';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-church-door', 'west', 'the-nave', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-church-door', 'east', 'the-corn-side', NULL);

UPDATE rooms SET name = 'The Nave', description = 'The nave has lost all its light. Pews are set out as for a full service. On the end of each hangs a loop of cord with a tally in it, and a small bench has been placed crossways at the front, facing all the rest.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -9, map_y = -8, map_z = 1 WHERE id = 'the-nave';
DELETE FROM exits WHERE room_id = 'the-nave';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-nave', 'west', 'the-ringers-arch', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-nave', 'east', 'the-church-door', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-nave', 'north', 'the-vestry', NULL);

UPDATE rooms SET name = 'The Ringers'' Arch', description = 'An arch at the end of the nave, and the way south goes under it into the foot of the tower. The ringers'' rules are painted on a board: no spurs, no swearing, no ringing out of turn. Below, in a different paint: no ringing.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -10, map_y = -8, map_z = 1 WHERE id = 'the-ringers-arch';
DELETE FROM exits WHERE room_id = 'the-ringers-arch';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-ringers-arch', 'east', 'the-nave', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-ringers-arch', 'south', 'the-ringers-stair', NULL);

UPDATE rooms SET name = 'The Ringers'' Stair', description = 'A stair winds up inside the tower wall, and the rope runs up the middle of it through a hole in every floor. It is as thick as a wrist and there is a woollen grip on it, red and white, quite bright.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -10, map_y = -7, map_z = 1 WHERE id = 'the-ringers-stair';
DELETE FROM exits WHERE room_id = 'the-ringers-stair';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-ringers-stair', 'west', 'the-great-bell', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-ringers-stair', 'north', 'the-ringers-arch', NULL);

UPDATE rooms SET name = 'The Great Bell', description = 'The great bell of Godleave hangs at eye level in a cage of oak, wider than a man''s two arms can reach. There are words round its lip that begin with I CALL. The clapper is greased, and the floor beneath it is worn by one pair of feet.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -11, map_y = -7, map_z = 1 WHERE id = 'the-great-bell';
DELETE FROM exits WHERE room_id = 'the-great-bell';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-great-bell', 'east', 'the-ringers-stair', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-great-bell', 'south', 'the-tower-ladder', NULL);

UPDATE rooms SET name = 'The Tower Ladder', description = 'A ladder goes up from the bell chamber through a hatch to the leads and the lofts beyond. The rungs are lashed with cord where they have broken. Every surface hums a little, all the time, too low to hear with anything but the hand.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -11, map_y = -6, map_z = 1 WHERE id = 'the-tower-ladder';
DELETE FROM exits WHERE room_id = 'the-tower-ladder';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-tower-ladder', 'east', 'the-belfry-hatch', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-tower-ladder', 'north', 'the-great-bell', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-tower-ladder', 'up', 'the-belfry-step', NULL);

UPDATE rooms SET name = 'The Belfry Hatch', description = 'A small square room beside the bell. A back stair came up into it through the floor, and the hole has been filled with rubble to the top and swept. A coat hangs on the door. There is a cot, a cup, a plate, and a chair with its back to the bell, all of it very clean.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -10, map_y = -6, map_z = 1 WHERE id = 'the-belfry-hatch';
DELETE FROM exits WHERE room_id = 'the-belfry-hatch';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-belfry-hatch', 'west', 'the-tower-ladder', NULL);

UPDATE rooms SET name = 'The Vestry', description = 'Robes hang on pegs along the wall, each with a paper pinned to the shoulder with a name on it. The register is on the table. It stops at the bottom of a page, and the next page has been ruled up ready and left.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -9, map_y = -9, map_z = 1 WHERE id = 'the-vestry';
DELETE FROM exits WHERE room_id = 'the-vestry';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-vestry', 'south', 'the-nave', NULL);

INSERT INTO rooms (id, zone, name, description, is_entry, is_safe, region, is_spawn, map_x, map_y, map_z) VALUES
  ('the-broken-stair', 'door', 'The Broken Stair', 'The stair inside the wall comes out here at the top of it, in a bare stone room. Half the steps have dropped away, and what is left of them is the half against the wall. There was a loop to look down on the ramp by, and it has been packed with straw. A low door goes through to the east, over the top of the great gate.', 0, 0, 'goodleave', 0, -12, -8, 1);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-broken-stair', 'east', 'the-gate-loft', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-broken-stair', 'down', 'the-gate-ramp', NULL);

INSERT INTO rooms (id, zone, name, description, is_entry, is_safe, region, is_spawn, map_x, map_y, map_z) VALUES
  ('the-gate-loft', 'door', 'The Gate Loft', 'The room over the great gate, long and low, with slots in the floor for dropping things on people. A plank has been laid across every slot and nailed. A second stair, a sound one, goes down from here to the street, and comes out just behind the doors.', 0, 0, 'goodleave', 0, -11, -8, 1);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-gate-loft', 'west', 'the-broken-stair', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-gate-loft', 'down', 'the-town-gate', NULL);

UPDATE rooms SET name = 'The Roof Stair', description = 'The east end of the lofts, and a proper stair with a rail, going up to the houses on the top street. A smell of polish comes down it. There are muddy marks on the treads, all of them going up.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -5, map_y = -6, map_z = 2 WHERE id = 'the-roof-stair';
DELETE FROM exits WHERE room_id = 'the-roof-stair';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-roof-stair', 'west', 'the-loft-door', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-roof-stair', 'up', 'the-top-landing', NULL);

UPDATE rooms SET name = 'The Crossed Beams', description = 'The roofs of two houses run into one another here, and their timbers cross and miss and cross again. There is a way through for someone who does not mind stooping. A lantern hook has been screwed into every second beam. A gap opens west.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -10, map_y = -7, map_z = 2 WHERE id = 'the-crossed-beams';
DELETE FROM exits WHERE room_id = 'the-crossed-beams';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-crossed-beams', 'west', 'the-thatch-space', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-crossed-beams', 'north', 'the-pigeon-loft', NULL);

UPDATE rooms SET name = 'The Pigeon Loft', description = 'Nest boxes from floor to rafters, five or six hundred, whitewashed. There are no birds. The doors of the boxes have all been fastened with a twist of wire, and in a box here and there something has been put by, wrapped in leaf.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -10, map_y = -8, map_z = 2 WHERE id = 'the-pigeon-loft';
DELETE FROM exits WHERE room_id = 'the-pigeon-loft';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-pigeon-loft', 'east', 'the-drying-loft', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-pigeon-loft', 'south', 'the-crossed-beams', NULL);

UPDATE rooms SET name = 'The Drying Loft', description = 'Lines have been strung from end to end and there are still a few things pegged on them, gone to lace. The slats in the wall let in thin stripes of draught, and everything on the lines moves together and then hangs still.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -9, map_y = -8, map_z = 2 WHERE id = 'the-drying-loft';
DELETE FROM exits WHERE room_id = 'the-drying-loft';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-drying-loft', 'west', 'the-pigeon-loft', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-drying-loft', 'east', 'the-loft-head', NULL);

UPDATE rooms SET name = 'The Loft Head', description = 'The top of the old way up from the market, with lofts leading off it. The trapdoor has been nailed down all the way round, and there is a very large stone beside it besides. On the wall is a painted hand pointing north, and the words ON NO ACCOUNT.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -8, map_y = -8, map_z = 2 WHERE id = 'the-loft-head';
DELETE FROM exits WHERE room_id = 'the-loft-head';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-loft-head', 'west', 'the-drying-loft', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-loft-head', 'north', 'the-gaolers-loft', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-loft-head', 'south', 'the-low-rafters', NULL);

UPDATE rooms SET name = 'The Low Rafters', description = 'The roof comes down so low here that the only way along is a plank laid across the joists, on hands and knees. There are other hands'' prints in the dust. They go the same way, and none come back.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -8, map_y = -7, map_z = 2 WHERE id = 'the-low-rafters';
DELETE FROM exits WHERE room_id = 'the-low-rafters';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-low-rafters', 'east', 'the-plank-walk', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-low-rafters', 'north', 'the-loft-head', NULL);

UPDATE rooms SET name = 'The Plank Walk', description = 'Planks go from one attic to the next across a drop between two houses. At the bottom of the drop, a long way down, there is a bit of street. A line has been hung alongside for a handhold. North, the walk goes on toward the hoist.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -7, map_y = -7, map_z = 2 WHERE id = 'the-plank-walk';
DELETE FROM exits WHERE room_id = 'the-plank-walk';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-plank-walk', 'west', 'the-low-rafters', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-plank-walk', 'north', 'the-hoist-walk', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-plank-walk', 'south', 'the-store-loft', NULL);

UPDATE rooms SET name = 'The Store Loft', description = 'Trunks, cots, a rocking horse, a mirror with a cloth over it. Every household put up here what it could not find room for. Each heap has a chalk line drawn round it, and in one place there are two lines, and a third between them.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -7, map_y = -6, map_z = 2 WHERE id = 'the-store-loft';
DELETE FROM exits WHERE room_id = 'the-store-loft';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-store-loft', 'east', 'the-loft-door', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-store-loft', 'north', 'the-plank-walk', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-store-loft', 'south', 'the-knocked-through-wall', NULL);

UPDATE rooms SET name = 'The Loft Door', description = 'A door that was once an outside door, high in a gable, opens now into other people''s roofs. The hole beside it, where a ladder came up from the market, has been boarded over. The step is scrubbed white. Someone has gone on scrubbing it, by the bucket and the brush.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -6, map_y = -6, map_z = 2 WHERE id = 'the-loft-door';
DELETE FROM exits WHERE room_id = 'the-loft-door';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-loft-door', 'west', 'the-store-loft', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-loft-door', 'east', 'the-roof-stair', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-loft-door', 'north', 'the-grain-store', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-loft-door', 'south', 'the-skylight', NULL);

UPDATE rooms SET name = 'The Grain Store', description = 'The town granary, a great dry room on staddle stones, though it is four floors from any ground. The hoppers are empty, and have been swept, and swept again with a finer brush. There is a guard''s chair in here, and a guard''s dinner.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -6, map_y = -7, map_z = 2 WHERE id = 'the-grain-store';
DELETE FROM exits WHERE room_id = 'the-grain-store';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-grain-store', 'east', 'the-far-grain', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-grain-store', 'south', 'the-loft-door', NULL);

UPDATE rooms SET name = 'The Far Grain', description = 'The last bay of the granary. Sacks are piled up here to the roof, full, and tied at the neck. They hold sand. Somebody has slit one, low down where it would not be noticed, and had then to sit down for a bit against the wall.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -5, map_y = -7, map_z = 2 WHERE id = 'the-far-grain';
DELETE FROM exits WHERE room_id = 'the-far-grain';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-far-grain', 'west', 'the-grain-store', NULL);

UPDATE rooms SET name = 'The Thatch Space', description = 'Under old thatch that was roofed over and forgotten. It is black and soft and warm, and it rustles after there is no longer anything moving. A tunnel has been worn through the straw, not very big, by something that uses it.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -11, map_y = -7, map_z = 2 WHERE id = 'the-thatch-space';
DELETE FROM exits WHERE room_id = 'the-thatch-space';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-thatch-space', 'east', 'the-crossed-beams', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-thatch-space', 'south', 'the-belfry-step', NULL);

UPDATE rooms SET name = 'The Belfry Step', description = 'A hatch from the tower comes up on to a lead-covered ledge between two roofs. The lead has been scratched with outlines of feet, dozens, as boys do, with letters inside them. One pair is much newer than the others.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -11, map_y = -6, map_z = 2 WHERE id = 'the-belfry-step';
DELETE FROM exits WHERE room_id = 'the-belfry-step';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-belfry-step', 'north', 'the-thatch-space', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-belfry-step', 'south', 'the-lead-valley', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-belfry-step', 'down', 'the-tower-ladder', NULL);

UPDATE rooms SET name = 'The Lead Valley', description = 'A gutter between two roofs, lined with lead and wide enough to walk in, going round a corner to the east. Here they caught the rain. The lead has a run of little dams across it made of clay, and rags, and somebody''s prayer book.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -11, map_y = -5, map_z = 2 WHERE id = 'the-lead-valley';
DELETE FROM exits WHERE room_id = 'the-lead-valley';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-lead-valley', 'east', 'the-chimney-stacks', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-lead-valley', 'north', 'the-belfry-step', NULL);

UPDATE rooms SET name = 'The Chimney Stacks', description = 'Chimneys come up through the floor here and go on up through the ceiling, eleven, all different. Every one is cold. Soot has been scraped off to a certain height, all the way round, and it is hard to think of any good use for soot.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -10, map_y = -5, map_z = 2 WHERE id = 'the-chimney-stacks';
DELETE FROM exits WHERE room_id = 'the-chimney-stacks';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-chimney-stacks', 'west', 'the-lead-valley', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-chimney-stacks', 'south', 'the-cold-flue', NULL);

UPDATE rooms SET name = 'The Cold Flue', description = 'A chimney broad enough to stand in has been opened at the side to make a passage. There are rungs in it. It smells of old fires, and a voice at the bottom of it would be very clear up here. A cushion has been put where a listener might sit.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -10, map_y = -4, map_z = 2 WHERE id = 'the-cold-flue';
DELETE FROM exits WHERE room_id = 'the-cold-flue';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-cold-flue', 'east', 'the-swallows-loft', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-cold-flue', 'north', 'the-chimney-stacks', NULL);

UPDATE rooms SET name = 'The Swallows'' Loft', description = 'Swallows'' nests line the ridge, empty cups of mud with a white streak below each. There must have been an open window. It has been filled with a door, on its side, and there are small bones along the bottom of the door.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -9, map_y = -4, map_z = 2 WHERE id = 'the-swallows-loft';
DELETE FROM exits WHERE room_id = 'the-swallows-loft';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-swallows-loft', 'west', 'the-cold-flue', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-swallows-loft', 'east', 'the-attic-beds', NULL);

UPDATE rooms SET name = 'The Attic Beds', description = 'A room for servants, six beds under a slope. The straw has been taken out of the mattresses. The tickings were folded and put back on the beds with great care, and there is a dress spread out on one of them, with its shoes.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -8, map_y = -4, map_z = 2 WHERE id = 'the-attic-beds';
DELETE FROM exits WHERE room_id = 'the-attic-beds';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-attic-beds', 'west', 'the-swallows-loft', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-attic-beds', 'east', 'the-slipped-tiles', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-attic-beds', 'north', 'the-rope-loft', NULL);

UPDATE rooms SET name = 'The Rope Loft', description = 'Rope, in coils, as high as the rafters: bell rope, well rope, window cord, washing line, clothes torn in strips and plaited. All of the rope in the town was brought up here. There is a bench for knotting it, and the bench is in use.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -8, map_y = -5, map_z = 2 WHERE id = 'the-rope-loft';
DELETE FROM exits WHERE room_id = 'the-rope-loft';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-rope-loft', 'east', 'the-knocked-through-wall', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-rope-loft', 'south', 'the-attic-beds', NULL);

UPDATE rooms SET name = 'The Slipped Tiles', description = 'A patch of tiles has gone from the roof and been covered by a table top. Chinks of air show round it. The floor beneath has rotted in a long tongue, and it is necessary to go round by the wall to the east.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -7, map_y = -4, map_z = 2 WHERE id = 'the-slipped-tiles';
DELETE FROM exits WHERE room_id = 'the-slipped-tiles';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-slipped-tiles', 'west', 'the-attic-beds', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-slipped-tiles', 'east', 'the-deck-ladder', NULL);

UPDATE rooms SET name = 'The Deck Ladder', description = 'A wide ladder, made to carry heavy men two at a time, goes up to a hatch in the floor of the top street. The hatch cover has cords on its underside and a man''s name painted on it, and ALDERMAN, much larger, after the name.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -6, map_y = -4, map_z = 2 WHERE id = 'the-deck-ladder';
DELETE FROM exits WHERE room_id = 'the-deck-ladder';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-deck-ladder', 'west', 'the-slipped-tiles', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-deck-ladder', 'north', 'the-skylight', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-deck-ladder', 'up', 'the-servants-stair', NULL);

UPDATE rooms SET name = 'The Skylight', description = 'One pane of thick green glass is let into the slope of the roof, furred over now with soot and moss. It was too small for anyone to get out by. The boards under it are bleached in a square, and that square has been polished by people sitting down in it, in turn.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -6, map_y = -5, map_z = 2 WHERE id = 'the-skylight';
DELETE FROM exits WHERE room_id = 'the-skylight';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-skylight', 'west', 'the-knocked-through-wall', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-skylight', 'north', 'the-loft-door', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-skylight', 'south', 'the-deck-ladder', NULL);

UPDATE rooms SET name = 'The Knocked-Through Wall', description = 'A hole has been smashed between two attics, from this side. The bricks lie on the other. Beyond it is a small room, very neatly kept, with a door that was never tied and a loaf tin on the table with a lock on it.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -7, map_y = -5, map_z = 2 WHERE id = 'the-knocked-through-wall';
DELETE FROM exits WHERE room_id = 'the-knocked-through-wall';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-knocked-through-wall', 'west', 'the-rope-loft', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-knocked-through-wall', 'east', 'the-skylight', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-knocked-through-wall', 'north', 'the-store-loft', NULL);

UPDATE rooms SET name = 'The Hoist Walk', description = 'A gangway of planks runs north beneath the roof toward the hoist, with a rail polished by sacks. The far half of it has been taken up, and there is only the drop. There are chalk strokes at the start of it, hundreds, and a line under them, and a number that was arrived at and then gone over again.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -7, map_y = -8, map_z = 2 WHERE id = 'the-hoist-walk';
DELETE FROM exits WHERE room_id = 'the-hoist-walk';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-hoist-walk', 'south', 'the-plank-walk', NULL);

UPDATE rooms SET name = 'The Sack Loft', description = 'Sacks by the thousand, folded flat and tied in twenties, not one with anything in it. They make a sort of maze. In the middle of it a trap is open in the floor, with a rope going down through it to the market. There is a nest among them, big enough for a person, with a candle end in a saucer, and a good book.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -5, map_y = -9, map_z = 2 WHERE id = 'the-sack-loft';
DELETE FROM exits WHERE room_id = 'the-sack-loft';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-sack-loft', 'north', 'the-hoist-beam', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-sack-loft', 'down', 'the-charter-stone', NULL);

UPDATE rooms SET name = 'The Hoist Beam', description = 'The great beam of the hoist passes through here on its way out to the air, black with grease and as thick as a horse. The weights that worked it have been unhooked and lined up. Each has a rag tied round it, so that it should not clink.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -5, map_y = -10, map_z = 2 WHERE id = 'the-hoist-beam';
DELETE FROM exits WHERE room_id = 'the-hoist-beam';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-hoist-beam', 'west', 'the-long-drop', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-hoist-beam', 'south', 'the-sack-loft', NULL);

UPDATE rooms SET name = 'The Long Drop', description = 'The floor stops short of the wall here to make room for the chain, and beside the gangway there is nothing at all. A long way down there is a small square of road. A shoe is on the edge, placed there, its lace undone.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -6, map_y = -10, map_z = 2 WHERE id = 'the-long-drop';
DELETE FROM exits WHERE room_id = 'the-long-drop';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-long-drop', 'east', 'the-hoist-beam', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-long-drop', 'north', 'the-hoist-door', NULL);

UPDATE rooms SET name = 'The Hoist Door', description = 'A pair of loading doors high in the wall of the town, one of them hanging out over the air. The chain comes in here off its beam. It is as far down as it looks. The sill has been gripped by a great many fingers, and it is the inside of it that is worn.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -6, map_y = -11, map_z = 2 WHERE id = 'the-hoist-door';
DELETE FROM exits WHERE room_id = 'the-hoist-door';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-hoist-door', 'south', 'the-long-drop', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-hoist-door', 'down', 'the-hanging-chain', NULL);

UPDATE rooms SET name = 'The Gaoler''s Loft', description = 'The gaoler lived next to his work. He had a table, a lamp, one spoon, and a set of hooks for keys with a picture drawn under each. The only picture without its key is a bell. West there is an iron door with a slot in it.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -8, map_y = -9, map_z = 2 WHERE id = 'the-gaolers-loft';
DELETE FROM exits WHERE room_id = 'the-gaolers-loft';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-gaolers-loft', 'west', 'the-lock-up', 'lock-up-key');
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-gaolers-loft', 'south', 'the-loft-head', NULL);

UPDATE rooms SET name = 'The Lock-Up', description = 'Four cells and a corridor, whitewashed. The cells are open. In the ceiling a hatch opens into the council''s own rooms, with irons set in the wall to climb by. On the inside of the iron door somebody has scratched, small and very neat, IT IS BETTER IN HERE.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -9, map_y = -9, map_z = 2 WHERE id = 'the-lock-up';
DELETE FROM exits WHERE room_id = 'the-lock-up';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-lock-up', 'east', 'the-gaolers-loft', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-lock-up', 'up', 'the-gaolers-stair', NULL);

UPDATE rooms SET name = 'The Top Landing', description = 'The stair from the lofts ends here at a landing with a carpet on it. There is a brass tray for cards on a stand, and a mat, and past the mat the walls are papered. Nothing below had paper on the walls. The bottom of the door frame has been cut away in a curve, to let wide skirts by.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -5, map_y = -6, map_z = 3 WHERE id = 'the-top-landing';
DELETE FROM exits WHERE room_id = 'the-top-landing';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-top-landing', 'east', 'the-coat-pegs', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-top-landing', 'north', 'the-tiled-passage', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-top-landing', 'down', 'the-roof-stair', NULL);

UPDATE rooms SET name = 'The Tiled Passage', description = 'Black and white tiles go up the walls on both sides, laid like a board for a game. It has all been washed. The water was wrung out into a pail, and the pail stands by the wall with a lid on and a label.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -5, map_y = -7, map_z = 3 WHERE id = 'the-tiled-passage';
DELETE FROM exits WHERE room_id = 'the-tiled-passage';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-tiled-passage', 'north', 'the-stopped-clock', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-tiled-passage', 'south', 'the-top-landing', NULL);

UPDATE rooms SET name = 'The Coat Pegs', description = 'Long coats hang along one side on brass pegs, good ones, with fur at the neck. The pockets have all been turned out. Under them is a rack for walking sticks, and every stick in it has been cut down to a point.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -4, map_y = -6, map_z = 3 WHERE id = 'the-coat-pegs';
DELETE FROM exits WHERE room_id = 'the-coat-pegs';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-coat-pegs', 'west', 'the-top-landing', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-coat-pegs', 'north', 'the-portraits', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-coat-pegs', 'south', 'the-panelled-hall', NULL);

UPDATE rooms SET name = 'The Stopped Clock', description = 'A tall clock stands against the wall with its door open and its weights on the floor. It was the best clock in the town, by the plate on it. Both of the hands have been taken off, and the dial has been turned round to face the wood.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -5, map_y = -8, map_z = 3 WHERE id = 'the-stopped-clock';
DELETE FROM exits WHERE room_id = 'the-stopped-clock';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-stopped-clock', 'west', 'the-window-seat', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-stopped-clock', 'east', 'the-card-room', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-stopped-clock', 'south', 'the-tiled-passage', NULL);

UPDATE rooms SET name = 'The Window Seat', description = 'A deep window with a cushioned seat in it, built when there was something outside. What is outside now is a brick wall, an arm''s length off. Somebody has sat here a good deal all the same. The cushion is worn through on one side.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -6, map_y = -8, map_z = 3 WHERE id = 'the-window-seat';
DELETE FROM exits WHERE room_id = 'the-window-seat';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-window-seat', 'east', 'the-stopped-clock', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-window-seat', 'north', 'the-glass-cupboards', NULL);

UPDATE rooms SET name = 'The Glass Cupboards', description = 'Glass-fronted cupboards go up to the ceiling on both sides, locked, with the good china in them. There are gaps on the shelves. In every gap is a paper giving the name of the piece, and who broke it.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -6, map_y = -9, map_z = 3 WHERE id = 'the-glass-cupboards';
DELETE FROM exits WHERE room_id = 'the-glass-cupboards';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-glass-cupboards', 'north', 'the-top-street', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-glass-cupboards', 'south', 'the-window-seat', NULL);

UPDATE rooms SET name = 'The Top Street', description = 'A real street, indoors, the last one the town ever built. It is paved, and every slab of the paving had to be carried up four floors. There is a scraper at each step and a brass number on each door, and a notice on the wall in gold paint.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -6, map_y = -10, map_z = 3 WHERE id = 'the-top-street';
DELETE FROM exits WHERE room_id = 'the-top-street';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-top-street', 'west', 'the-serving-door', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-top-street', 'east', 'the-brass-knockers', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-top-street', 'south', 'the-glass-cupboards', NULL);

UPDATE rooms SET name = 'The Brass Knockers', description = 'Three front doors side by side, each with a brass knocker in the shape of a hand. The knockers have been bound up in flannel, and the letter slits are stuffed with it. Across all three doors runs one cord, and it is silk.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -5, map_y = -10, map_z = 3 WHERE id = 'the-brass-knockers';
DELETE FROM exits WHERE room_id = 'the-brass-knockers';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-brass-knockers', 'west', 'the-top-street', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-brass-knockers', 'east', 'the-streets-end', NULL);

UPDATE rooms SET name = 'The Street''s End', description = 'The street ends at an iron railing with a gate in it, waist high, for show. Behind it is a trough of earth as long as a bed, with a row of sticks in it. Things were planted here. Each of the sticks has a label.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -4, map_y = -10, map_z = 3 WHERE id = 'the-streets-end';
DELETE FROM exits WHERE room_id = 'the-streets-end';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-streets-end', 'west', 'the-brass-knockers', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-streets-end', 'south', 'the-covered-chairs', NULL);

UPDATE rooms SET name = 'The Covered Chairs', description = 'A long drawing room, with all the chairs in dust sheets and pushed back against the walls. There are twenty or so. It is not easy, going down the middle of them, to be sure that each is only a chair.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -4, map_y = -9, map_z = 3 WHERE id = 'the-covered-chairs';
DELETE FROM exits WHERE room_id = 'the-covered-chairs';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-covered-chairs', 'north', 'the-streets-end', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-covered-chairs', 'south', 'the-card-room', NULL);

UPDATE rooms SET name = 'The Card Room', description = 'Small round tables covered in green cloth, with a hand of cards dealt out at every place, face down. The stakes are beside them in little heaps. They were not playing for money.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -4, map_y = -8, map_z = 3 WHERE id = 'the-card-room';
DELETE FROM exits WHERE room_id = 'the-card-room';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-card-room', 'west', 'the-stopped-clock', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-card-room', 'north', 'the-covered-chairs', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-card-room', 'south', 'the-portraits', NULL);

UPDATE rooms SET name = 'The Portraits', description = 'Faces in gold frames go all up the walls, men in tall hats, one above another, back to the founding of the town. The last seven were done by the same painter. He was not given time to finish any of them.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -4, map_y = -7, map_z = 3 WHERE id = 'the-portraits';
DELETE FROM exits WHERE room_id = 'the-portraits';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-portraits', 'east', 'the-sewing-chair', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-portraits', 'north', 'the-card-room', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-portraits', 'south', 'the-coat-pegs', NULL);

UPDATE rooms SET name = 'The Sewing Chair', description = 'A low chair by a table with a basket of mending on it. The mending is all done and folded. The cloth on the chair has been unpicked for its thread, right back to the wood and the horsehair.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -3, map_y = -7, map_z = 3 WHERE id = 'the-sewing-chair';
DELETE FROM exits WHERE room_id = 'the-sewing-chair';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-sewing-chair', 'west', 'the-portraits', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-sewing-chair', 'south', 'the-small-beds', NULL);

UPDATE rooms SET name = 'The Small Beds', description = 'Four small beds in a row, with a saucer for a night-light on the shelf above them. The covers have been turned down ready. There are bars on the window, to keep children in, and as many again outside those, newer, and thicker.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -3, map_y = -6, map_z = 3 WHERE id = 'the-small-beds';
DELETE FROM exits WHERE room_id = 'the-small-beds';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-small-beds', 'north', 'the-sewing-chair', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-small-beds', 'south', 'the-nursery', NULL);

UPDATE rooms SET name = 'The Nursery', description = 'Toys have been put away on the shelves in order of size. There is a town among them, made of wood, with a wall round it and a gate that opens and shuts. It has been played with a great deal. The gate has been glued.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -3, map_y = -5, map_z = 3 WHERE id = 'the-nursery';
DELETE FROM exits WHERE room_id = 'the-nursery';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-nursery', 'west', 'the-panelled-hall', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-nursery', 'north', 'the-small-beds', NULL);

UPDATE rooms SET name = 'The Panelled Hall', description = 'Dark panels go from floor to ceiling, and there is a hearth with a stone shield over it, and on the shield a gate. One of the panels is a door. It has been left open to show that there is nobody in there.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -4, map_y = -5, map_z = 3 WHERE id = 'the-panelled-hall';
DELETE FROM exits WHERE room_id = 'the-panelled-hall';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-panelled-hall', 'east', 'the-nursery', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-panelled-hall', 'north', 'the-coat-pegs', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-panelled-hall', 'south', 'the-boot-room', NULL);

UPDATE rooms SET name = 'The Boot Room', description = 'Boots stand on the shelves in pairs, with the names of their owners chalked on the soles. A boy did them. He had a stool, a box of brushes, and a bed under the bench no longer than the bench. Some of the boots have been boiled.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -4, map_y = -4, map_z = 3 WHERE id = 'the-boot-room';
DELETE FROM exits WHERE room_id = 'the-boot-room';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-boot-room', 'west', 'the-bell-wires', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-boot-room', 'north', 'the-panelled-hall', NULL);

UPDATE rooms SET name = 'The Bell Wires', description = 'Wires come in through the wall and run along under the ceiling to a row of little bells on springs, one for every room on the street, with its name below it in gold. The cook would have stood here and looked up to see who wanted her.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -5, map_y = -4, map_z = 3 WHERE id = 'the-bell-wires';
DELETE FROM exits WHERE room_id = 'the-bell-wires';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-bell-wires', 'west', 'the-servants-stair', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-bell-wires', 'east', 'the-boot-room', NULL);

UPDATE rooms SET name = 'The Servants'' Stair', description = 'The wide ladder from the lofts comes up here through a hatch into the back of a house. There is a hook by it with an apron on. The floor on this side of the door is bare scrubbed board, and on the far side it has been polished.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -6, map_y = -4, map_z = 3 WHERE id = 'the-servants-stair';
DELETE FROM exits WHERE room_id = 'the-servants-stair';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-servants-stair', 'east', 'the-bell-wires', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-servants-stair', 'down', 'the-deck-ladder', NULL);

UPDATE rooms SET name = 'The Serving Door', description = 'A pair of doors covered in green cloth, made to swing both ways and not be heard. Dishes went through here. On the shelf beside them is a line of silver covers, each as big as a helmet, and polished.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -7, map_y = -10, map_z = 3 WHERE id = 'the-serving-door';
DELETE FROM exits WHERE room_id = 'the-serving-door';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-serving-door', 'west', 'the-painted-room', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-serving-door', 'east', 'the-top-street', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-serving-door', 'north', 'the-long-table', NULL);

UPDATE rooms SET name = 'The Long Table', description = 'A table of dark polished wood that would take twenty a side, with candlesticks down the middle and no candles in them. Seven places are laid, all at one end. The rest of the chairs have been carried off.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -7, map_y = -11, map_z = 3 WHERE id = 'the-long-table';
DELETE FROM exits WHERE room_id = 'the-long-table';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-long-table', 'west', 'the-swept-hearth', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-long-table', 'east', 'the-back-kitchen', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-long-table', 'south', 'the-serving-door', NULL);

UPDATE rooms SET name = 'The Swept Hearth', description = 'A wide marble hearth, swept so clean that it might never have had a fire in it. The brush and the pan are hung up in their places. In the wood basket are the legs of a good many chairs, sorted by length.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -8, map_y = -11, map_z = 3 WHERE id = 'the-swept-hearth';
DELETE FROM exits WHERE room_id = 'the-swept-hearth';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-swept-hearth', 'east', 'the-long-table', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-swept-hearth', 'south', 'the-painted-room', NULL);

UPDATE rooms SET name = 'The Painted Room', description = 'A room painted all round to be a garden. There are walks in it, and fountains, and ladies under trees. The paint has been rubbed away at the height of a mouth, wherever there is fruit.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -8, map_y = -10, map_z = 3 WHERE id = 'the-painted-room';
DELETE FROM exits WHERE room_id = 'the-painted-room';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-painted-room', 'west', 'the-best-bedroom', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-painted-room', 'east', 'the-serving-door', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-painted-room', 'north', 'the-swept-hearth', NULL);

UPDATE rooms SET name = 'The Back Kitchen', description = 'A kitchen with a stone sink and a row of copper pans, the largest big enough to sit in. There is a board on the wall with the week''s dinners chalked on it, seven days, and they have been chalked one over another for a long time.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -6, map_y = -11, map_z = 3 WHERE id = 'the-back-kitchen';
DELETE FROM exits WHERE room_id = 'the-back-kitchen';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-back-kitchen', 'west', 'the-long-table', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-back-kitchen', 'east', 'the-cold-larder', NULL);

UPDATE rooms SET name = 'The Cold Larder', description = 'A small room with hooks in the ceiling and slate shelves, made to be colder than the rest. It is. There is a lock on the door as big as a loaf, and there are marks round it on both sides.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -5, map_y = -11, map_z = 3 WHERE id = 'the-cold-larder';
DELETE FROM exits WHERE room_id = 'the-cold-larder';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-cold-larder', 'west', 'the-back-kitchen', NULL);

UPDATE rooms SET name = 'The Best Bedroom', description = 'A bed like a small house, with a roof, and curtains, and four carved posts, and steps to get up into it. The curtains are drawn on the far side. The shape of more than one person has been lain into the feathers.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -9, map_y = -10, map_z = 3 WHERE id = 'the-best-bedroom';
DELETE FROM exits WHERE room_id = 'the-best-bedroom';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-best-bedroom', 'west', 'the-clerks-room', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-best-bedroom', 'east', 'the-painted-room', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-best-bedroom', 'north', 'the-linen-presses', NULL);

UPDATE rooms SET name = 'The Linen Presses', description = 'Oak presses stand open, full of sheets, with lavender between them. They go from the floor to the ceiling. The sheets have been sewn up, every one, along three sides.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -9, map_y = -11, map_z = 3 WHERE id = 'the-linen-presses';
DELETE FROM exits WHERE room_id = 'the-linen-presses';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-linen-presses', 'west', 'the-washstand', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-linen-presses', 'south', 'the-best-bedroom', NULL);

UPDATE rooms SET name = 'The Washstand', description = 'A marble stand with a basin and a jug, and a towel hung square on its rail. A mirror was over it. Somebody has taken out the glass and hung the frame back up.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -10, map_y = -11, map_z = 3 WHERE id = 'the-washstand';
DELETE FROM exits WHERE room_id = 'the-washstand';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-washstand', 'east', 'the-linen-presses', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-washstand', 'south', 'the-clerks-room', NULL);

UPDATE rooms SET name = 'The Clerks'' Room', description = 'High desks, four of them, with a rail for the feet. The ink has dried in the wells like black glass. Every pen has been cut new and laid on a clean sheet.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -10, map_y = -10, map_z = 3 WHERE id = 'the-clerks-room';
DELETE FROM exits WHERE room_id = 'the-clerks-room';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-clerks-room', 'east', 'the-best-bedroom', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-clerks-room', 'north', 'the-washstand', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-clerks-room', 'south', 'the-ledger-shelves', NULL);

UPDATE rooms SET name = 'The Ledger Shelves', description = 'Ledgers, bound in red, with the years on the backs in gold. They go round three sides of the room and stop halfway along a shelf. The next forty have been bound ready, with their years on, and are blank.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -10, map_y = -9, map_z = 3 WHERE id = 'the-ledger-shelves';
DELETE FROM exits WHERE room_id = 'the-ledger-shelves';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-ledger-shelves', 'west', 'the-seal-press', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-ledger-shelves', 'north', 'the-clerks-room', NULL);

UPDATE rooms SET name = 'The Seal Press', description = 'An iron press, with a wheel on the top, for putting the town''s seal on things. It is bolted to the floor. A sheet is still in it, and the wheel has been run down as far as it would go and tied there.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -11, map_y = -9, map_z = 3 WHERE id = 'the-seal-press';
DELETE FROM exits WHERE room_id = 'the-seal-press';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-seal-press', 'east', 'the-ledger-shelves', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-seal-press', 'south', 'the-burnt-papers', NULL);

UPDATE rooms SET name = 'The Burnt Papers', description = 'A room knee deep in paper ash, with a hearth in it no bigger than a hat. They burnt things in that for as long as they could, and then just burnt them on the floor. The boards are charred through in one place.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -11, map_y = -8, map_z = 3 WHERE id = 'the-burnt-papers';
DELETE FROM exits WHERE room_id = 'the-burnt-papers';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-burnt-papers', 'east', 'the-robing-room', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-burnt-papers', 'north', 'the-seal-press', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-burnt-papers', 'south', 'the-side-door', NULL);

UPDATE rooms SET name = 'The Robing Room', description = 'Seven hooks along a wall, and a long glass turned round to face it. A gown has left its shape in dust behind every hook, and over every hook but one there is a name on a brass plate.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -10, map_y = -8, map_z = 3 WHERE id = 'the-robing-room';
DELETE FROM exits WHERE room_id = 'the-robing-room';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-robing-room', 'west', 'the-burnt-papers', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-robing-room', 'east', 'the-barred-door', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-robing-room', 'south', 'the-tall-hats', NULL);

UPDATE rooms SET name = 'The Tall Hats', description = 'Hat boxes are stacked along the walls to the ceiling, round, black, and numbered. A tall hat was for the council and for nobody else. A wooden head stands on a table to keep the best one in shape.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -10, map_y = -7, map_z = 3 WHERE id = 'the-tall-hats';
DELETE FROM exits WHERE room_id = 'the-tall-hats';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-tall-hats', 'west', 'the-side-door', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-tall-hats', 'east', 'the-show-of-hands', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-tall-hats', 'north', 'the-robing-room', NULL);

UPDATE rooms SET name = 'The Show of Hands', description = 'A square room, bare of furniture but for a small table with a handbell. On the wall, where everybody could see, seven hands have been drawn round in chalk. They are all raised.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -9, map_y = -7, map_z = 3 WHERE id = 'the-show-of-hands';
DELETE FROM exits WHERE room_id = 'the-show-of-hands';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-show-of-hands', 'west', 'the-tall-hats', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-show-of-hands', 'south', 'the-waiting-bench', NULL);

UPDATE rooms SET name = 'The Waiting Bench', description = 'A long hard bench down one side of a passage, for people who had come to ask for something. It has been polished by them. There is a bell-pull at the end, and a list of those who were before you.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -9, map_y = -6, map_z = 3 WHERE id = 'the-waiting-bench';
DELETE FROM exits WHERE room_id = 'the-waiting-bench';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-waiting-bench', 'west', 'the-last-stair', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-waiting-bench', 'north', 'the-show-of-hands', NULL);

UPDATE rooms SET name = 'The Last Stair', description = 'A narrow stair, the last in the town, goes up between two walls to the open deck. Air comes down it. The treads are covered in lead, and the lead is dented by a heavy man''s nailed boots, up and down, up and down.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -10, map_y = -6, map_z = 3 WHERE id = 'the-last-stair';
DELETE FROM exits WHERE room_id = 'the-last-stair';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-last-stair', 'east', 'the-waiting-bench', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-last-stair', 'up', 'the-roof-stairhead', NULL);

UPDATE rooms SET name = 'The Side Door', description = 'A small plain door in the side of the council''s rooms, with a shutter in it at the height of an eye. It was for people who were not to be seen coming in. It is tied, like the rest, but with a bow.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -11, map_y = -7, map_z = 3 WHERE id = 'the-side-door';
DELETE FROM exits WHERE room_id = 'the-side-door';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-side-door', 'east', 'the-tall-hats', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-side-door', 'north', 'the-burnt-papers', NULL);

UPDATE rooms SET name = 'The Gaoler''s Stair', description = 'The irons from the lock-up come up here through a hatch in the floor, into a room with nothing in it but a rail. People were stood at the rail to be told what had been decided. The wood has been gripped until it is furred like a rope.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -9, map_y = -9, map_z = 3 WHERE id = 'the-gaolers-stair';
DELETE FROM exits WHERE room_id = 'the-gaolers-stair';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-gaolers-stair', 'south', 'the-barred-door', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-gaolers-stair', 'down', 'the-lock-up', NULL);

UPDATE rooms SET name = 'The Barred Door', description = 'A thick door with three bars to it, all of them drawn back, and drawn back so long ago that they have rusted there. A wedge has been put under the door to hold it wide. There is a card on a nail beside it.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -9, map_y = -8, map_z = 3 WHERE id = 'the-barred-door';
DELETE FROM exits WHERE room_id = 'the-barred-door';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-barred-door', 'west', 'the-robing-room', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-barred-door', 'north', 'the-gaolers-stair', NULL);

UPDATE rooms SET name = 'The West Beacon', description = 'The west corner of the deck, with an iron basket on a pole for a beacon. It is full of dry wood, laid ready. They had something here that could be seen for twenty miles, and it has never once been lit.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -10, map_y = -7, map_z = 4 WHERE id = 'the-west-beacon';
DELETE FROM exits WHERE room_id = 'the-west-beacon';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-west-beacon', 'east', 'the-cracked-lead', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-west-beacon', 'south', 'the-roof-stairhead', NULL);

UPDATE rooms SET name = 'The Cracked Lead', description = 'The deck is lead over oak, and the lead has cracked in a long black line. Grass has seeded in it. North of it there is the road, very small, and nobody on this side of the rail to be seen by it.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -9, map_y = -7, map_z = 4 WHERE id = 'the-cracked-lead';
DELETE FROM exits WHERE room_id = 'the-cracked-lead';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-cracked-lead', 'west', 'the-west-beacon', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-cracked-lead', 'east', 'the-lock-up-hatch', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-cracked-lead', 'south', 'the-cold-chimneys', NULL);

UPDATE rooms SET name = 'The Lock-Up Hatch', description = 'An iron hatch is set in the deck, with a grating, over a shaft that went down to the lock-up. Prisoners could be looked at. The hatch has been riveted shut. A bench has been put beside it for the purpose, and there is a peg on the back of it for a hat.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -8, map_y = -7, map_z = 4 WHERE id = 'the-lock-up-hatch';
DELETE FROM exits WHERE room_id = 'the-lock-up-hatch';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-lock-up-hatch', 'west', 'the-cracked-lead', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-lock-up-hatch', 'east', 'the-flagstaff', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-lock-up-hatch', 'south', 'the-north-walk', NULL);

UPDATE rooms SET name = 'The Flagstaff', description = 'The town''s flagstaff, as tall again as anything else in Godleave. The flag has been hauled up to the top and has frayed away there to a hem. The rope is tied off with six knots where one would have done.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -7, map_y = -7, map_z = 4 WHERE id = 'the-flagstaff';
DELETE FROM exits WHERE room_id = 'the-flagstaff';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-flagstaff', 'west', 'the-lock-up-hatch', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-flagstaff', 'east', 'the-long-view-north', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-flagstaff', 'south', 'the-rain-butts', NULL);

UPDATE rooms SET name = 'The Long View North', description = 'The deck''s north corner, over the road. Beyond it the great white figure lies out on its hill, and this is the only place it can be seen from whole. It is waving. Or else it is holding up its hand for somebody to stop.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -6, map_y = -7, map_z = 4 WHERE id = 'the-long-view-north';
DELETE FROM exits WHERE room_id = 'the-long-view-north';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-long-view-north', 'west', 'the-flagstaff', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-long-view-north', 'south', 'the-road-side', NULL);

UPDATE rooms SET name = 'The Roof Stairhead', description = 'The last stair in the town comes up here under a little hood. The deck lies open before it, five wide strides of lead between one thing and the next, level as a table, with nothing on it to stand behind.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -10, map_y = -6, map_z = 4 WHERE id = 'the-roof-stairhead';
DELETE FROM exits WHERE room_id = 'the-roof-stairhead';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-roof-stairhead', 'east', 'the-cold-chimneys', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-roof-stairhead', 'north', 'the-west-beacon', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-roof-stairhead', 'south', 'the-west-walk', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-roof-stairhead', 'down', 'the-last-stair', NULL);

UPDATE rooms SET name = 'The Cold Chimneys', description = 'The tops of the town''s chimneys stand along here in a row, capped with slates, and there is a brick on every slate. Nobody was to know from outside how many fires there were in Godleave, or, later on, how few.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -9, map_y = -6, map_z = 4 WHERE id = 'the-cold-chimneys';
DELETE FROM exits WHERE room_id = 'the-cold-chimneys';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-cold-chimneys', 'west', 'the-roof-stairhead', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-cold-chimneys', 'east', 'the-north-walk', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-cold-chimneys', 'north', 'the-cracked-lead', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-cold-chimneys', 'south', 'the-aldermans-table', NULL);

UPDATE rooms SET name = 'The North Walk', description = 'A clear walk across the deck, railed on neither side. There are the marks of heels in the lead, a line there and a line back, from here to the middle and round. It was the same pair of boots each time, and they were nailed.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -8, map_y = -6, map_z = 4 WHERE id = 'the-north-walk';
DELETE FROM exits WHERE room_id = 'the-north-walk';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-north-walk', 'west', 'the-cold-chimneys', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-north-walk', 'east', 'the-rain-butts', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-north-walk', 'north', 'the-lock-up-hatch', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-north-walk', 'south', 'the-aldermans-chair', NULL);

UPDATE rooms SET name = 'The Rain Butts', description = 'Six great butts catch the rain from the deck. Five are dry. There is a tap on the sixth with a padlock on the tap, and a measure on a hook, and the measure holds about as much as an egg cup.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -7, map_y = -6, map_z = 4 WHERE id = 'the-rain-butts';
DELETE FROM exits WHERE room_id = 'the-rain-butts';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-rain-butts', 'west', 'the-north-walk', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-rain-butts', 'east', 'the-road-side', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-rain-butts', 'north', 'the-flagstaff', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-rain-butts', 'south', 'the-town-chest', NULL);

UPDATE rooms SET name = 'The Road Side', description = 'The east edge of the deck looks along the road toward the fields and the roofs of the other town. It has smoke over it. A chair has been bolted to the deck here, facing that way, so that it can face no other.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -6, map_y = -6, map_z = 4 WHERE id = 'the-road-side';
DELETE FROM exits WHERE room_id = 'the-road-side';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-road-side', 'west', 'the-rain-butts', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-road-side', 'north', 'the-long-view-north', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-road-side', 'south', 'the-east-walk', NULL);

UPDATE rooms SET name = 'The West Walk', description = 'Lead underfoot and sky above, and the hill falling away to the west. A row of nails has been driven in along the edge of the deck with their points up. They would not have stopped anybody coming in.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -10, map_y = -5, map_z = 4 WHERE id = 'the-west-walk';
DELETE FROM exits WHERE room_id = 'the-west-walk';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-west-walk', 'east', 'the-aldermans-table', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-west-walk', 'north', 'the-roof-stairhead', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-west-walk', 'south', 'the-downs-side', NULL);

UPDATE rooms SET name = 'The Alderman''s Table', description = 'A long oak table was carried up here in pieces and put together again on the open deck. The minutes of a meeting are nailed to it, a nail to every sheet. The same seven people were present each time, then six, then five.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -9, map_y = -5, map_z = 4 WHERE id = 'the-aldermans-table';
DELETE FROM exits WHERE room_id = 'the-aldermans-table';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-aldermans-table', 'west', 'the-west-walk', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-aldermans-table', 'east', 'the-aldermans-chair', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-aldermans-table', 'north', 'the-cold-chimneys', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-aldermans-table', 'south', 'the-gallery-rail', NULL);

UPDATE rooms SET name = 'The Empty Council', description = 'The middle of the High Floor, and the middle of the town. Seven posts have been set up along one side of it. On six of them hangs a black gown with a tall hat over it, empty, and the moth has been in them. The seventh post is bare. From here there can be seen every way up and every way in, and nothing at all of the street. Four nets of knotted cord lie flat on the lead, one on each side.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -8, map_y = -5, map_z = 4 WHERE id = 'the-aldermans-chair';
DELETE FROM exits WHERE room_id = 'the-aldermans-chair';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-aldermans-chair', 'west', 'the-aldermans-table', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-aldermans-chair', 'east', 'the-town-chest', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-aldermans-chair', 'north', 'the-north-walk', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-aldermans-chair', 'south', 'the-south-walk', NULL);

UPDATE rooms SET name = 'The Town Chest', description = 'The town chest sits on the deck in an iron cage, the size of a bed, with one keyhole and the arms of Godleave on its lid: a gate, shut. Somebody used to be locked in with the chest at night.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -7, map_y = -5, map_z = 4 WHERE id = 'the-town-chest';
DELETE FROM exits WHERE room_id = 'the-town-chest';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-town-chest', 'west', 'the-aldermans-chair', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-town-chest', 'east', 'the-east-walk', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-town-chest', 'north', 'the-rain-butts', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-town-chest', 'south', 'the-burnt-signals', NULL);

UPDATE rooms SET name = 'The East Walk', description = 'The heel marks turn here. There is a place at the rail where he stopped each time, going by how deep it is. It is just where the smoke of the other town is in the way of the view.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -6, map_y = -5, map_z = 4 WHERE id = 'the-east-walk';
DELETE FROM exits WHERE room_id = 'the-east-walk';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-east-walk', 'west', 'the-town-chest', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-east-walk', 'north', 'the-road-side', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-east-walk', 'south', 'unthank-side', NULL);

UPDATE rooms SET name = 'The Downs Side', description = 'The hill drops away below the edge of the deck, tier under tier, and then it is all downs, green and empty. The gate ramp can be seen from here from end to end. There is a pile of round stones by the rail, each about as big as a head.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -10, map_y = -4, map_z = 4 WHERE id = 'the-downs-side';
DELETE FROM exits WHERE room_id = 'the-downs-side';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-downs-side', 'east', 'the-gallery-rail', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-downs-side', 'north', 'the-west-walk', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-downs-side', 'south', 'the-south-corner', NULL);

UPDATE rooms SET name = 'The Gallery Rail', description = 'The rail here is turned and carved, and came out of the church. It has been set up facing in instead of out. A row of hassocks is laid along it, on the lead, and they have split and sprouted.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -9, map_y = -4, map_z = 4 WHERE id = 'the-gallery-rail';
DELETE FROM exits WHERE room_id = 'the-gallery-rail';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-gallery-rail', 'west', 'the-downs-side', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-gallery-rail', 'east', 'the-south-walk', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-gallery-rail', 'north', 'the-aldermans-table', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-gallery-rail', 'south', 'the-loose-boards', NULL);

UPDATE rooms SET name = 'The South Walk', description = 'The walk along the south side of the deck. Tar has been painted over every joint, again and again, till it stands up in ridges. He did not want anything getting in from below, not even a draught.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -8, map_y = -4, map_z = 4 WHERE id = 'the-south-walk';
DELETE FROM exits WHERE room_id = 'the-south-walk';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-south-walk', 'west', 'the-gallery-rail', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-south-walk', 'east', 'the-burnt-signals', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-south-walk', 'north', 'the-aldermans-chair', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-south-walk', 'south', 'the-old-banner', NULL);

UPDATE rooms SET name = 'The Burnt Signals', description = 'Black patches on the lead where small fires were lit, one after another, in a row. Beside them are what is left of some coloured cloths. Somebody did signal, then. By the state of the ash it was stamped out each time.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -7, map_y = -4, map_z = 4 WHERE id = 'the-burnt-signals';
DELETE FROM exits WHERE room_id = 'the-burnt-signals';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-burnt-signals', 'west', 'the-south-walk', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-burnt-signals', 'east', 'unthank-side', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-burnt-signals', 'north', 'the-town-chest', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-burnt-signals', 'south', 'the-rook-stacks', NULL);

UPDATE rooms SET name = 'Unthank Side', description = 'From this edge of the deck there is a way to see down into the lanes of the other town, on the other side of the fields: the well, the washing, people as small as seeds. There is a ledge, and there are the marks of elbows.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -6, map_y = -4, map_z = 4 WHERE id = 'unthank-side';
DELETE FROM exits WHERE room_id = 'unthank-side';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('unthank-side', 'west', 'the-burnt-signals', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('unthank-side', 'north', 'the-east-walk', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('unthank-side', 'south', 'the-deck-stairhead', NULL);

UPDATE rooms SET name = 'The South Corner', description = 'The south corner. The wind gets in under the lead here and lifts it and lets it down with a slow clap. It sounds like one person being polite. A weight has been put on it, and then another, and it goes on.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -10, map_y = -3, map_z = 4 WHERE id = 'the-south-corner';
DELETE FROM exits WHERE room_id = 'the-south-corner';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-south-corner', 'east', 'the-loose-boards', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-south-corner', 'north', 'the-downs-side', NULL);

UPDATE rooms SET name = 'The Loose Boards', description = 'Some of the lead has been stripped off here and the boards underneath are bare and springy. There are gaps. Down through them are the houses of the top street, and a smell of dust, and cord.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -9, map_y = -3, map_z = 4 WHERE id = 'the-loose-boards';
DELETE FROM exits WHERE room_id = 'the-loose-boards';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-loose-boards', 'west', 'the-south-corner', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-loose-boards', 'east', 'the-old-banner', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-loose-boards', 'north', 'the-gallery-rail', NULL);

UPDATE rooms SET name = 'The Old Banner', description = 'A banner on two poles lies along the deck where it blew down. It was made with a great deal of gold thread. BY LEAVE, it says, and the rest is underneath, and too heavy with wet to turn over.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -8, map_y = -3, map_z = 4 WHERE id = 'the-old-banner';
DELETE FROM exits WHERE room_id = 'the-old-banner';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-old-banner', 'west', 'the-loose-boards', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-old-banner', 'east', 'the-rook-stacks', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-old-banner', 'north', 'the-south-walk', NULL);

UPDATE rooms SET name = 'The Rook Stacks', description = 'Rooks have built on a cluster of chimneys, great shaggy heaps of stick, and used whatever was to hand: cord, chiefly, and one or two long white strips of linen. The nests are old. They have been left as well.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -7, map_y = -3, map_z = 4 WHERE id = 'the-rook-stacks';
DELETE FROM exits WHERE room_id = 'the-rook-stacks';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-rook-stacks', 'west', 'the-old-banner', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-rook-stacks', 'east', 'the-deck-stairhead', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-rook-stacks', 'north', 'the-burnt-signals', NULL);

UPDATE rooms SET name = 'The Deck Stairhead', description = 'A heavy ladder came up here through a square hatch, and the hatch has been screwed down and tarred over. There is a line painted on the lead in front of it with the words STAND AND STATE. The paint is worn away behind the line. In front of it, it is as good as new.', is_entry = 0, is_safe = 0,
  region = 'goodleave', is_spawn = 0, map_x = -6, map_y = -3, map_z = 4 WHERE id = 'the-deck-stairhead';
DELETE FROM exits WHERE room_id = 'the-deck-stairhead';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-deck-stairhead', 'west', 'the-rook-stacks', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-deck-stairhead', 'north', 'unthank-side', NULL);

UPDATE rooms SET name = 'The Ladder Wall', description = 'Here the way passes right beneath the wall of the town. A siege ladder stands against it, spiked at the foot, thick as a mast, and reaches an upper window with its shutters broken in. The army tried this place in passing, or thought about it. They did not take the ladder with them.', is_entry = 0, is_safe = 0,
  region = 'north', is_spawn = 0, map_x = -7, map_y = -2, map_z = 0 WHERE id = 'the-ladder-wall';
DELETE FROM exits WHERE room_id = 'the-ladder-wall';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-ladder-wall', 'west', 'the-buried-flagstones', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-ladder-wall', 'east', 'the-thyme-bank', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-ladder-wall', 'up', 'the-ladder-window', NULL);

UPDATE rooms SET name = 'The Supply Halt', description = 'A stopping place on the army''s road. Barrel hoops lie in a heap. There are three long hollows where tents were trenched against the wet, and the corners are as square as the day they were dug.', is_entry = 0, is_safe = 0,
  region = 'north', is_spawn = 0, map_x = -3, map_y = -6, map_z = 0 WHERE id = 'the-supply-halt';
DELETE FROM exits WHERE room_id = 'the-supply-halt';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-supply-halt', 'south', 'the-trampled-down', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-supply-halt', 'north', 'the-mule-graves', NULL);

UPDATE rooms SET name = 'The Gate Ramp', description = 'The ramp comes up to the town gate of Godleave and stops. The great doors are shut, and rope has been passed through both ring handles and round and round and tied, on the outside, and tarred. Beside them a little postern has rotted off its hinges, and a broken stair goes up inside the wall.', is_entry = 0, is_safe = 0,
  region = 'north', is_spawn = 0, map_x = -12, map_y = -8, map_z = 0 WHERE id = 'the-gate-ramp';
DELETE FROM exits WHERE room_id = 'the-gate-ramp';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-gate-ramp', 'north', 'the-worn-ramp', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-gate-ramp', 'south', 'the-dry-ditch', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-gate-ramp', 'up', 'the-broken-stair', NULL);

UPDATE rooms SET name = 'The Dry Ditch', description = 'The town ditch, deep and steep and always dry, for no water will stay in chalk. Broken pots and sweepings lie down the town side in a long pale fan. The top of the heap is all of one season, and then there is no more.', is_entry = 0, is_safe = 0,
  region = 'north', is_spawn = 0, map_x = -12, map_y = -7, map_z = 0 WHERE id = 'the-dry-ditch';
DELETE FROM exits WHERE room_id = 'the-dry-ditch';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-dry-ditch', 'north', 'the-gate-ramp', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-dry-ditch', 'south', 'the-flint-patches', NULL);

INSERT INTO rooms (id, zone, name, description, is_entry, is_safe, region, is_spawn, map_x, map_y, map_z) VALUES
  ('the-flint-patches', 'door', 'The Flint Patches', 'Rough grass under the west wall of the town, with the chalk showing through it in scuffs. The wall is patched with black flint wherever the big stones gave, and no two of the patches are by the same hand. The neatest is the newest, and it is the lowest down.', 0, 0, 'north', 0, -12, -6, 0);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-flint-patches', 'north', 'the-dry-ditch', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-flint-patches', 'south', 'the-green-stains', NULL);

INSERT INTO rooms (id, zone, name, description, is_entry, is_safe, region, is_spawn, map_x, map_y, map_z) VALUES
  ('the-green-stains', 'door', 'The Green Stains', 'Long green stains run down the wall here from holes no bigger than a fist, and the grass stands thickest where they stop. Whatever came out of them came for a good many years. The holes are dry now, and moss has begun to close them.', 0, 0, 'north', 0, -12, -5, 0);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-green-stains', 'north', 'the-flint-patches', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-green-stains', 'south', 'the-shut-windows', NULL);

INSERT INTO rooms (id, zone, name, description, is_entry, is_safe, region, is_spawn, map_x, map_y, map_z) VALUES
  ('the-shut-windows', 'door', 'The Shut Windows', 'The timber storey leans out over the way, with a row of small windows in it, all shut, a long way out of reach. Under each there is a dent in the turf. A good deal has been thrown out of them at one time and another, and the bits have been trodden in.', 0, 0, 'north', 0, -12, -4, 0);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-shut-windows', 'north', 'the-green-stains', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-shut-windows', 'south', 'the-turn-of-the-wall', NULL);

INSERT INTO rooms (id, zone, name, description, is_entry, is_safe, region, is_spawn, map_x, map_y, map_z) VALUES
  ('the-turn-of-the-wall', 'door', 'The Turn of the Wall', 'The west wall comes to its end and begins to go round. The ground falls away from the foot of it, and people going down slantwise have trodden the grass into short steps. The stones at the turn are the biggest of any, and lean in on one another like old men.', 0, 0, 'north', 0, -12, -3, 0);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-turn-of-the-wall', 'north', 'the-shut-windows', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-turn-of-the-wall', 'south', 'the-south-slope', NULL);

UPDATE rooms SET name = 'The South Slope', description = 'The hill''s south side, very steep, terraced once for beans or vines. From here the walls go straight up and the town goes up behind them, roof on roof, to a flat top like a table with a rail round it. Not one window is open.', is_entry = 0, is_safe = 0,
  region = 'north', is_spawn = 0, map_x = -12, map_y = -2, map_z = 0 WHERE id = 'the-south-slope';
DELETE FROM exits WHERE room_id = 'the-south-slope';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-south-slope', 'north', 'the-turn-of-the-wall', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-south-slope', 'east', 'the-wall-foot', NULL);

UPDATE rooms SET name = 'The Wall Foot', description = 'The bottom of the wall. The oldest stones are huge and have sunk; the ones above are smaller and squarer, and then come brick and beam. A row of little drains empties here down long green stains. None has run lately.', is_entry = 0, is_safe = 0,
  region = 'north', is_spawn = 0, map_x = -11, map_y = -2, map_z = 0 WHERE id = 'the-wall-foot';
DELETE FROM exits WHERE room_id = 'the-wall-foot';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-wall-foot', 'west', 'the-south-slope', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-wall-foot', 'east', 'the-fallen-coping', NULL);

UPDATE rooms SET name = 'The Fallen Coping', description = 'The top course of the wall has come away along this length and lies on the turf in order, like a dropped necklace. The turf has started up between the blocks. Something has made a bed under the longest.', is_entry = 0, is_safe = 0,
  region = 'north', is_spawn = 0, map_x = -10, map_y = -2, map_z = 0 WHERE id = 'the-fallen-coping';
DELETE FROM exits WHERE room_id = 'the-fallen-coping';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-fallen-coping', 'west', 'the-wall-foot', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-fallen-coping', 'east', 'the-hare-down', NULL);

UPDATE rooms SET name = 'The Hare Down', description = 'Close-bitten turf, rising and falling like slow water. It is all runs and forms and droppings, and there are places where the grass is worn in a ring from being danced on. The town looks down over the edge of the hill.', is_entry = 0, is_safe = 0,
  region = 'north', is_spawn = 0, map_x = -9, map_y = -2, map_z = 0 WHERE id = 'the-hare-down';
DELETE FROM exits WHERE room_id = 'the-hare-down';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-hare-down', 'west', 'the-fallen-coping', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-hare-down', 'east', 'the-buried-flagstones', NULL);

UPDATE rooms SET name = 'The Buried Flagstones', description = 'A corner of paving shows where the turf has slipped, squared and fitted, with a drain down its middle. It goes on under the grass, by the feel of it, in both directions. There was a house out here once, outside the walls, and a tidy one.', is_entry = 0, is_safe = 0,
  region = 'north', is_spawn = 0, map_x = -8, map_y = -2, map_z = 0 WHERE id = 'the-buried-flagstones';
DELETE FROM exits WHERE room_id = 'the-buried-flagstones';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-buried-flagstones', 'west', 'the-hare-down', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-buried-flagstones', 'east', 'the-ladder-wall', NULL);

UPDATE rooms SET name = 'The Thyme Bank', description = 'An old bank gone over entirely to thyme, a thick low mat of it that lets out its smell at every step. Ant heaps stand all through it like cushions. More than one of them has been sat on.', is_entry = 0, is_safe = 0,
  region = 'north', is_spawn = 0, map_x = -6, map_y = -2, map_z = 0 WHERE id = 'the-thyme-bank';
DELETE FROM exits WHERE room_id = 'the-thyme-bank';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-thyme-bank', 'west', 'the-ladder-wall', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-thyme-bank', 'east', 'the-hind-lawn', NULL);

UPDATE rooms SET name = 'The Hind Lawn', description = 'A long green lap of the downs with a fold of ground on every side, so that nothing in it can be seen from the road. The grass is cropped to velvet. There are slots pressed all over it, neat and deep, and the round flat places where a herd has lain down together.', is_entry = 0, is_safe = 0,
  region = 'north', is_spawn = 0, map_x = -5, map_y = -2, map_z = 0 WHERE id = 'the-hind-lawn';
DELETE FROM exits WHERE room_id = 'the-hind-lawn';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-hind-lawn', 'west', 'the-thyme-bank', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-hind-lawn', 'east', 'the-dew-pan', NULL);

UPDATE rooms SET name = 'The Dew Pan', description = 'A round pond on bare chalk, clay-bottomed, no wider than a room, that fills itself from nothing and is always full. A dipper on a chain is fixed to a stone at the edge. The chain is new.', is_entry = 0, is_safe = 0,
  region = 'north', is_spawn = 0, map_x = -4, map_y = -2, map_z = 0 WHERE id = 'the-dew-pan';
DELETE FROM exits WHERE room_id = 'the-dew-pan';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-dew-pan', 'west', 'the-hind-lawn', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-dew-pan', 'east', 'the-track-side', NULL);

UPDATE rooms SET name = 'The Track Side', description = 'The downs end at a torn edge, where the army''s road was cut through them without any kind of asking. The turf hangs over it in a fringe. On the far side it goes on just the same, as if nothing had happened between.', is_entry = 0, is_safe = 0,
  region = 'north', is_spawn = 0, map_x = -3, map_y = -2, map_z = 0 WHERE id = 'the-track-side';
DELETE FROM exits WHERE room_id = 'the-track-side';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-track-side', 'west', 'the-dew-pan', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-track-side', 'north', 'the-armys-wait', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-track-side', 'south', 'the-dropped-shot', NULL);

UPDATE rooms SET name = 'The Army''s Wait', description = 'The track broadens to a trampled field where the wagons were drawn up to wait. They made themselves at home: a gaming board scratched on a flat stone, a boot sole, a row of initials cut in the turf that can still be read by feel.', is_entry = 0, is_safe = 0,
  region = 'north', is_spawn = 0, map_x = -3, map_y = -3, map_z = 0 WHERE id = 'the-armys-wait';
DELETE FROM exits WHERE room_id = 'the-armys-wait';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-armys-wait', 'south', 'the-track-side', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-armys-wait', 'north', 'the-cook-pits', NULL);

UPDATE rooms SET name = 'The Dropped Shot', description = 'Stone balls for a siege engine, dressed round, each the weight of a grown sheep. A cart shed them and went on without them. They rolled to the lowest place and have stayed there together, half sunk, like eggs.', is_entry = 0, is_safe = 0,
  region = 'north', is_spawn = 0, map_x = -3, map_y = -1, map_z = 0 WHERE id = 'the-dropped-shot';
DELETE FROM exits WHERE room_id = 'the-dropped-shot';
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-dropped-shot', 'south', 'the-deep-ruts', NULL);
INSERT OR REPLACE INTO exits (room_id, dir, to_room, key_item) VALUES ('the-dropped-shot', 'north', 'the-track-side', NULL);
