-- THE OVERWORKS STAND OVER THE KEEP (2026-12-27).
--
-- The seven rooms on top of the walls had squares of their own that were never set over
-- the fortress they belong to: they lay four rows too far north and one too far west,
-- hard up against Goodleave on the floor-up sheet of the map. The broken battlement goes
-- over the wall breach it climbs down to, and the other six move with it, so nothing
-- about how they lie to each other changes.
UPDATE rooms SET map_x = map_x + 1, map_y = map_y + 4
 WHERE id IN ('the-wall-walk', 'the-watch-turret', 'the-bell-cote', 'the-broken-battlement',
              'the-leaning-spire', 'the-rotted-scaffold', 'the-weepers-crown');
