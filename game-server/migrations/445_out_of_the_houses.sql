-- Nothing wild walks through a house where somebody lives (works-life.ts HOUSES), and the
-- West Rocks have no way off them but the island house. The otter there dens at the
-- landing instead, with the lake on three sides of it.
UPDATE mob_spawns SET room_id = 'the-island-landing' WHERE id = 'spawn-otter@the-west-rocks#0';
