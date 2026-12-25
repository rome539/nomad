-- Nothing in the north cleaned up after the packs but six ravens. Four of the mountain's
-- carrion vultures live there now, two on the crags, one on the downs and one on the heath, and fly to the dead.
INSERT INTO mob_spawns (id, template_id, room_id) VALUES ('spawn-carrion-vulture@the-split-boulder#0', 'carrion-vulture', 'the-split-boulder');
INSERT INTO mob_spawns (id, template_id, room_id) VALUES ('spawn-carrion-vulture@the-bare-shoulder#0', 'carrion-vulture', 'the-bare-shoulder');
INSERT INTO mob_spawns (id, template_id, room_id) VALUES ('spawn-carrion-vulture@the-pale-ridge#0', 'carrion-vulture', 'the-pale-ridge');
INSERT INTO mob_spawns (id, template_id, room_id) VALUES ('spawn-carrion-vulture@the-dry-pan#0', 'carrion-vulture', 'the-dry-pan');
-- ...so its looks are not the mountain's alone.
UPDATE mob_templates SET description = 'Hunched on the ground with its wings half open and its bald neck sunk between them, and it does not move as you come up, because moving is expensive and you are not yet food. When it does go it takes three heavy strides downhill and falls into the air and is instantly better at this than anything else alive.' WHERE id = 'carrion-vulture';
