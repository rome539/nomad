-- THE LAKE IS THREE WIDER (2026-12-29).
--
-- It was seven rooms over at its widest and the island filled a third of that. Everything east of
-- the lake goes over by three squares: the hill pastures and the quarry, and with them the east half
-- of the old road, the crossing and the mountain, which are on the same sheet. No room out there
-- loses a door. The island and the lake's east side go out with them, and the squares they leave
-- are the new water (460), so the island is out in the middle of it, ten moves from the north
-- landing. These doors come off here because there is something between their rooms now.
-- Matches regions/north-lake.
UPDATE rooms SET map_x = map_x + 3 WHERE map_x >= 26
  OR id IN ('the-west-rocks', 'the-island-garden', 'the-east-point', 'the-island-house', 'the-island-landing', 'the-lee-water', 'the-islands-back', 'the-bright-water', 'the-bare-rock', 'the-islands-shadow', 'the-still-water', 'the-far-water', 'the-windy-water', 'the-pike-water', 'the-quiet-reach', 'the-shelving-water', 'the-boat-ribs', 'the-low-pasture');
DELETE FROM exits WHERE (room_id = 'the-alder-bend' AND to_room = 'the-beckside-road') OR (room_id = 'the-beckside-road' AND to_room = 'the-alder-bend');
DELETE FROM exits WHERE (room_id = 'the-bare-neck' AND to_room = 'the-second-stone') OR (room_id = 'the-second-stone' AND to_room = 'the-bare-neck');
DELETE FROM exits WHERE (room_id = 'the-beck-rise' AND to_room = 'the-empty-fold') OR (room_id = 'the-empty-fold' AND to_room = 'the-beck-rise');
DELETE FROM exits WHERE (room_id = 'the-gill-narrows' AND to_room = 'the-shepherds-ford') OR (room_id = 'the-shepherds-ford' AND to_room = 'the-gill-narrows');
DELETE FROM exits WHERE (room_id = 'the-open-stretch' AND to_room = 'the-saddle-gap') OR (room_id = 'the-saddle-gap' AND to_room = 'the-open-stretch');
DELETE FROM exits WHERE (room_id = 'the-kingfisher-bank' AND to_room = 'the-rotten-punt') OR (room_id = 'the-rotten-punt' AND to_room = 'the-kingfisher-bank');
DELETE FROM exits WHERE (room_id = 'the-eel-beds' AND to_room = 'the-overhang-water') OR (room_id = 'the-overhang-water' AND to_room = 'the-eel-beds');
DELETE FROM exits WHERE (room_id = 'the-plank-drift' AND to_room = 'the-spoon-springs') OR (room_id = 'the-spoon-springs' AND to_room = 'the-plank-drift');
DELETE FROM exits WHERE (room_id = 'the-cold-water' AND to_room = 'the-lee-water') OR (room_id = 'the-lee-water' AND to_room = 'the-cold-water');
DELETE FROM exits WHERE (room_id = 'the-cold-water' AND to_room = 'the-shelving-water') OR (room_id = 'the-shelving-water' AND to_room = 'the-cold-water');
DELETE FROM exits WHERE (room_id = 'the-rocking-water' AND to_room = 'the-islands-shadow') OR (room_id = 'the-islands-shadow' AND to_room = 'the-rocking-water');
DELETE FROM exits WHERE (room_id = 'the-deep-hole' AND to_room = 'the-islands-shadow') OR (room_id = 'the-islands-shadow' AND to_room = 'the-deep-hole');
DELETE FROM exits WHERE (room_id = 'the-deep-hole' AND to_room = 'the-bare-rock') OR (room_id = 'the-bare-rock' AND to_room = 'the-deep-hole');
DELETE FROM exits WHERE (room_id = 'the-bell-post' AND to_room = 'the-low-pasture') OR (room_id = 'the-low-pasture' AND to_room = 'the-bell-post');
UPDATE rooms SET description = 'The deep line that the boat takes out from the shore, kept clear of weed by nothing more than going up and down it. The island is a good way off down the lake, with its one roof, and the line bends away east to reach it. There is a slow swirl under the keel, a good way down.'
  WHERE id = 'the-boats-way';
UPDATE rooms SET description = 'Two currents meet out here and neither will give way, and the boat does what a cork would. It is quite safe, probably. There are things washed together in the slack between, a pail, a shoe, a wooden spoon, and always the same ones.'
  WHERE id = 'the-rocking-water';
