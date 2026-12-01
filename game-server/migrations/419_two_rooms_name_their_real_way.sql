-- 419: TWO ROOMS NAME A WAY THAT IS NOT THERE (2026-12-01 audit). The Hut Yard
-- sent a path east, and its ways are west and south; the Tower Gap called the
-- notch the only way east, and the notch is north. Each now names its real way.
-- The Tower Gap's source is regions/mountain-5.rooms, changed with this; the Hut
-- Yard has no region file (mig 221 built it).

UPDATE rooms SET description = 'A scrape of level ground behind the hut with a low wall round two sides of it, where the peats were stacked and the water butt stood and a man could stand out of the wind to do anything that needed both hands. A path goes on south from it along the top, because whoever lived here did not only ever come and go one way.'
  WHERE id = 'the-hut-yard';
UPDATE rooms SET description = 'The gap between the last two towers, floored with rubble and roofed with sky, and the wind funnels through it hard enough that you go through leaning. On the far side the ground rises to the notch and the notch, to the north, is the only way on from here.'
  WHERE id = 'the-tower-gap';
