-- THE TOWN ON THE HILL IS GODLEAVE (2026-12-30).
--
-- One letter fewer than it was, everywhere anybody reads it: the rooms that name the
-- town, three things carried out of it, its chest, and whatever the vestry's book has
-- down by that name already. The region's key in the code keeps its old spelling, and
-- so do the picture files. Matches regions/goodleave-1 to 4 and the north's.
UPDATE rooms SET description = replace(replace(description, 'Goodleave', 'Godleave'), 'GOODLEAVE', 'GODLEAVE') WHERE description LIKE '%Goodleave%';
UPDATE item_templates SET description = replace(replace(description, 'Goodleave', 'Godleave'), 'GOODLEAVE', 'GODLEAVE') WHERE description LIKE '%Goodleave%';
UPDATE caches SET description = replace(replace(description, 'Goodleave', 'Godleave'), 'GOODLEAVE', 'GODLEAVE') WHERE description LIKE '%Goodleave%';
UPDATE chronicle SET what = replace(replace(what, 'Goodleave', 'Godleave'), 'GOODLEAVE', 'GODLEAVE') WHERE what LIKE '%Goodleave%';
