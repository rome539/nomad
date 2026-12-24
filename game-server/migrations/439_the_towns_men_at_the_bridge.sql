-- Unthank sends two men down to stand at the road bridge when it is the town's
-- (src/bridge-hold.ts). They have no spawn rows: the town puts them there and calls them home.
INSERT OR IGNORE INTO mob_templates (id, name, description, level, max_hp, dmg_min, dmg_max, respawn_secs, is_boss, loot_item, loot_chance, armor, gear_item, gear_drop, bleed, stun) VALUES
('unthank-man', 'a man from Unthank', 'A broad, anxious man in a brown working coat, with a long plain staff that was something else last week. There is a flour sack at his feet for whatever is put in it. He stands very straight when he remembers to.', 2, 28, 3, 5, 1200, 0, '', 0.0, 0, '', 0.0, 0, 0.0);
