-- THE ISLAND'S STEPS FACE EAST (2026-12-29).
--
-- The landing stood on the island's north side, straight across from the north jetty with
-- two rooms of water between, and the lake that goes all the way round it was never rowed.
-- The steps and the point with the bench on it change places. The steps go down on the east
-- side now, seven moves from either shore, and the north side is rock, with nowhere to put
-- a boat. No room is new and none is gone; the point has a new name, since it points north.
-- Matches regions/north-lake.
DELETE FROM exits WHERE room_id = 'the-island-landing' OR to_room = 'the-island-landing'
  OR room_id = 'the-east-point' OR to_room = 'the-east-point';
INSERT INTO exits (room_id, dir, to_room) VALUES
  ('the-island-landing', 'west',  'the-island-garden'),
  ('the-island-garden',  'east',  'the-island-landing'),
  ('the-island-landing', 'east',  'the-far-water'),
  ('the-far-water',      'west',  'the-island-landing'),
  ('the-east-point',     'south', 'the-island-garden'),
  ('the-island-garden',  'north', 'the-east-point');
UPDATE rooms SET map_x = 24, map_y = -3 WHERE id = 'the-island-landing';
UPDATE rooms SET map_x = 23, map_y = -4, name = 'The Bench Rocks',
  description = 'The island narrows to a grass bank, a bench, and the end of it, with rocks below that no boat could come in to. On the bench the initials of two people are cut together. A path of sunk stones goes back to the garden, and it has been kept weeded by somebody on their knees.'
  WHERE id = 'the-east-point';
UPDATE rooms SET description = 'The deep line that the boat takes out from the shore, kept clear of weed by nothing more than going up and down it. The island is ahead with its one roof, all rocks on this side, and the line bends away east to go round. There is a slow swirl under the keel, a good way down.'
  WHERE id = 'the-boats-way';
UPDATE rooms SET description = 'Stone steps go up out of the lake on the island side, and there is nothing else near. The east shore is a green line with dots on it. Down over the side, at the limit of seeing, a row of straight dark shapes goes along the bottom, evenly, like the stumps of a hedge.'
  WHERE id = 'the-far-water';
