-- THE GREAT RING COMES NORTH (2026-12-30).
--
-- Nobody up there carried one. The people who would have a town's keys, or a works', do
-- now, at the odds the ring has always had (297): three in a hundred for the bellman, the
-- first tier and the head hauler, one in a hundred for a door-tier. Whoever has one can be
-- heard to, as anywhere else (keys.ts).
INSERT OR REPLACE INTO mob_keys (template_id, key_item, drop_chance) VALUES
  ('the-bellman',    'ring-of-keys', 0.03),
  ('the-first-tier', 'ring-of-keys', 0.03),
  ('head-hauler',    'ring-of-keys', 0.03),
  ('door-tier',      'ring-of-keys', 0.01);
