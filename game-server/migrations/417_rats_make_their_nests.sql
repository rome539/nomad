-- 417: the brood-rat comes only from a nest the rats make (ratnest.ts).
-- She no longer spawns in the Rat-Warren or the Litter Chamber, and no rat is
-- born a brood-rat by chance. The rare-blood link stays at no chance, so her
-- journal page still names her a form of the rat.
DELETE FROM mob_spawns WHERE template_id = 'brood-rat';
UPDATE mob_variants SET chance = 0 WHERE base_id = 'rat' AND variant_id = 'brood-rat';
