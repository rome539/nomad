-- UNDER THE REEVE'S FLOOR (2026-12-30).
--
-- The box in the reeve's house at Assart End gave gear one time in six. It gives some about
-- half the time now, like the others (471): the shard oftener, and two plain pieces no floor
-- has, such as a reeve would put by. The greatblade keeps its chance.
INSERT OR REPLACE INTO cache_loot (cache_id, item_id, chance) VALUES
  ('reeves-floor', 'throwing-shard', 0.30), ('reeves-floor', 'steel-bonnet', 0.20), ('reeves-floor', 'watchmans-boots', 0.20);
