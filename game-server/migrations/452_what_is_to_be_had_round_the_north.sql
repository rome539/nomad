-- WHAT IS TO BE HAD IN THE LANDS ROUND THE NORTH (2026-12-26). Only what a room's own words
-- already have in it, and the two boxes the robbers and the furze were written round. Nothing
-- of anybody's: not the carr's tallied stack, nor the goatherd's stones.
INSERT INTO ground_spawns (item_id, room_id, regrows) VALUES
('bloodwort', 'the-sour-corner', 1),
('bloodwort', 'the-bloodwort-bed', 1),
('watercress', 'the-upper-spring', 1),
('watercress', 'the-cress-runnel', 1),
('bog-moss', 'the-sundew-bed', 1),
('bog-moss', 'the-green-lawn', 1),
('split-wood', 'the-snapped-alder', 1),
('split-wood', 'the-burners-platform', 1),
('split-wood', 'the-cut-clearing', 1),
('hoof-fungus', 'the-bracket-tree', 1),
('hoof-fungus', 'the-drowned-birches', 1),
('beech-mast', 'the-bank-field', 1),
('hazelnuts', 'the-rock-birches', 1),
('mussels', 'the-long-sill', 1),
('bone-offcuts', 'the-shelf-of-bones', 1),
('loose-rock', 'the-first-field', 1),
('loose-rock', 'the-clearance-heap', 1),
('loose-rock', 'the-threaded-scree', 1),
('loose-rock', 'the-gravel-chute', 1),
('loose-rock', 'the-shingle-beach', 1);

INSERT INTO caches (id, room_id, name, description, key_item, refill_secs) VALUES
('box-furze', 'the-hidden-floor', 'a sunk chest', 'A chest let down into the ground until its lid is level with the needles, and the lid swept. The lock has been stopped with wax to keep the damp out.', 'strongbox-key', 1800),
('box-robbers', 'the-robbers-stack', 'the robbers'' strongbox', 'An iron box at the back under the slabs, with somebody else''s name on it in brass. They have tried a hammer on it, and a bigger hammer. It is a good lock.', 'strongbox-key', 1800);

INSERT INTO cache_loot (cache_id, item_id, chance) VALUES
('box-furze', 'dried-meat', 0.4),
('box-furze', 'torch', 0.3),
('box-furze', 'linen-dressing', 0.3),
('box-furze', 'hide-cloak', 0.2),
('box-furze', 'gaze-hide-gaiters', 0.2),
('box-furze', 'hand-rolled-smokes', 0.08),
('box-furze', 'crushed-pack', 0.06),
('box-robbers', 'hardtack', 0.4),
('box-robbers', 'leather-offcuts', 0.3),
('box-robbers', 'iron', 0.2),
('box-robbers', 'rusted-sallet', 0.2),
('box-robbers', 'cloak-pin', 0.12),
('box-robbers', 'dry-cigarettes', 0.08),
('box-robbers', 'surveyor-map', 0.06);

INSERT INTO mob_keys (template_id, key_item, drop_chance) VALUES ('the-waller', 'strongbox-key', 0.25);
