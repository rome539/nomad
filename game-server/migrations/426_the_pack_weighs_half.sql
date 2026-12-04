-- 426: THE PACK WEIGHS HALF (2026-12-04).
--
-- The pack's load was the first 3 loose gear pieces free, then a flat 3 kg a
-- piece whatever it was, and trophies nothing. Now everything in the pack, gear
-- and trophies alike, counts its own kilos at half on top of what is worn
-- (zone.ts packWeight, PACK_WEIGHT_SHARE). Food stays free.
--
-- So the heavy trophies get their weight. A whole pelt is a hide with the fur
-- on: the bear's 4 (as the bearskin mantle made from one), the lion's 8, a
-- wolf's 2. A fold of brood hide or a seal pelt 4, a cougar pelt and a red
-- hind's hide 3, the old grey's 2.5, a bear's skull 2. The still-cold heart is
-- a whole heart, 2. Forge iron is a bar of iron, and split wood a bundle, 2 each.
-- Everything else keeps the weight it already had (feathers, fangs, keys and
-- tokens nothing; carvings, antlers and small pelts 0.5-2).
UPDATE item_templates SET weight = 8   WHERE id = 'lion-pelt';
UPDATE item_templates SET weight = 4   WHERE id IN ('bear-pelt', 'brood-hide', 'seal-pelt');
UPDATE item_templates SET weight = 3   WHERE id IN ('cougar-pelt', 'hind-hide');
UPDATE item_templates SET weight = 2.5 WHERE id = 'old-greys-pelt';
UPDATE item_templates SET weight = 2   WHERE id IN ('wolf-pelt', 'hill-wolf-pelt', 'bear-skull', 'deep-heart', 'iron', 'split-wood');
