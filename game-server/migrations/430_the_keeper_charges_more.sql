-- THE KEEPER CHARGES MORE (2026-12-06).
--
-- One easy trophy bought a torch, a dressing, a meal: a new wanderer was never
-- short of anything for long, and supplies were worth nothing as pay. The
-- keeper's supplies and food now cost three times what they did, so a trophy
-- buys one thing, not a pack's worth. Forge stuff, keys, the map, the lantern,
-- the journal and his word of the boxes are left where they were.
UPDATE fence_stock SET cost = cost * 3
 WHERE item_id IN ('hardtack', 'torch', 'keepers-soup', 'linen-dressing', 'bloodroot-poultice', 'smoked-haunch', 'salt-fish');
