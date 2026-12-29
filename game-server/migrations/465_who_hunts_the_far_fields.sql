-- WHO HUNTS THE FAR FIELDS (2026-12-29). 464 gave the farms' new fields twenty-two things to
-- be eaten and nothing to eat them. Four foxes, two badgers and two buzzards, and they keep to
-- the farms (works-life.ts, FARM_KEPT).
INSERT INTO mob_spawns (id, template_id, room_id) VALUES
('spawn-hill-fox@the-picked-stones#0', 'hill-fox', 'the-picked-stones'),
('spawn-hill-fox@the-plough-strips#0', 'hill-fox', 'the-plough-strips'),
('spawn-hill-fox@the-far-pasture#0', 'hill-fox', 'the-far-pasture'),
('spawn-hill-fox@the-crab-apples#0', 'hill-fox', 'the-crab-apples'),
('spawn-badger@the-clay-hole#0', 'badger', 'the-clay-hole'),
('spawn-badger@the-lone-elm#0', 'badger', 'the-lone-elm'),
('spawn-buzzard@the-rook-field#0', 'buzzard', 'the-rook-field'),
('spawn-buzzard@the-mown-meadow#0', 'buzzard', 'the-mown-meadow');
-- It said "this part of the wood", and it is not always in one.
UPDATE mob_templates SET description = 'Low, wide and grey, with a striped face and a great deal of forearm. It moves as if the ground belonged to it, and hereabouts it has a case.' WHERE id = 'badger';
