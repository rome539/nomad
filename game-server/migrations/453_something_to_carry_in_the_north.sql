-- SOMETHING TO CARRY IN THE NORTH (2026-12-26). A newcomer who wakes at a gate anywhere else
-- finds a weapon and something to wear within a dozen steps. In the north the nearest weapon
-- was twelve from Unthank, and twenty-six and more from the Bridge House and the Carriage House.
-- Common pieces only, and only where a room's own words have them. They come back by the same
-- dice as all the world's common gear (GEAR_REGROW_ODDS).
INSERT INTO ground_spawns (item_id, room_id, regrows) VALUES
  -- round Unthank, and never in a house
  ('lashed-plank-shield', 'the-yard-lane', 1),            -- the board along the side of it
  ('lopped-stave', 'the-bean-rows', 1),                   -- a bean pole
  ('rag-vest', 'the-scarecrow', 1),                       -- what the scarecrow has on
  ('splintered-cudgel', 'the-flint-heap', 1),             -- the hammer's split handle
  ('worn-boots', 'the-pony-ring', 1),                     -- deep enough to lose a boot in
  -- round the Carriage House
  ('splintered-cudgel', 'the-foot-of-the-steep', 1),      -- one of the wooden drags
  ('lashed-plank-shield', 'the-rotten-punt', 1),          -- the boat's own boards
  ('rag-vest', 'the-burnt-thorn', 1),                     -- the rags in it
  -- round the Bridge House
  ('quarterstaff', 'the-driftwood-heap', 1),              -- a spar
  ('lashed-plank-shield', 'the-cut-dune', 1),             -- the boards that hold it up
  ('cracked-leather-shoes', 'the-shore-path', 1);         -- boot prints, and bare ones
