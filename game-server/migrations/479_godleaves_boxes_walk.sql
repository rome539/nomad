-- 479: GODLEAVE'S BOXES WALK (2027-01-01). There were eight, and each was nailed to its room. Three
-- are gone: the porter's, the shop's and the small one behind the broken wall. Nothing was only in them.
-- The watch's chest, the vestry's and the roped trunk turn up somewhere new in the town each time, as
-- boxes do everywhere (STAYS_HOME_BOXES, zone-data.ts), so their words fit any room. The gaoler's stays
-- behind his locked door, and the town's own on the deck.
DELETE FROM cache_loot WHERE cache_id IN ('box-porter', 'box-chained-shop', 'box-knocked-through');
DELETE FROM caches WHERE id IN ('box-porter', 'box-chained-shop', 'box-knocked-through');
UPDATE caches SET description = 'The chest of the town watch, stencilled with a shut gate. The hasp has been tied as well as locked, and somebody has thought better of the tying.' WHERE id = 'box-watch';
UPDATE caches SET description = 'A tin-cornered trunk, roped both ways and locked. Somebody has chalked a name on the lid, and somebody else has chalked another over it.' WHERE id = 'box-store-loft';
