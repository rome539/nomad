-- HALF THE TIME (2026-12-30).
--
-- On the road, in the north and in Godleave a strongbox gave a piece of gear about one time in
-- three, and some of them one time in eight, where the wood's and the mountain's give one about
-- half the time. The plain pieces in them come up oftener now and have some company, all of it
-- gear no floor has. The rare, the epic and the legendary keep the chances they had. The two in
-- the north and the two in Godleave that were already better than even are as they were.
INSERT OR REPLACE INTO cache_loot (cache_id, item_id, chance) VALUES
  ('box-bothy', 'watchmans-boots', 0.25), ('box-bothy', 'boar-spear', 0.20),
  ('box-mill', 'hauling-jerkin', 0.35), ('box-mill', 'harness-leathers', 0.25),
  ('box-shelter', 'skinners-cap', 0.25), ('box-shelter', 'watchmans-boots', 0.25),
  ('carts-strongbox', 'harness-leathers', 0.30), ('carts-strongbox', 'steel-bonnet', 0.20),
  ('box-heath', 'gaze-hide-gaiters', 0.35), ('box-heath', 'skinners-cap', 0.20),
  ('box-valley', 'gaze-hide-gaiters', 0.30), ('box-valley', 'hook-pole', 0.25),
  ('box-levels', 'skinners-cap', 0.35), ('box-levels', 'wildfowlers-boots', 0.15),
  ('box-barge', 'wildfowlers-boots', 0.30), ('box-barge', 'tarred-net-cape', 0.15),
  ('box-tally', 'pinch-bar', 0.30), ('box-tally', 'leather-hard-hat', 0.25), ('box-tally', 'masons-mallet', 0.20),
  ('box-hunt', 'antler-tine-spear', 0.30), ('box-hunt', 'beaters-stave', 0.30), ('box-hunt', 'tarred-net-cape', 0.10),
  ('box-digger', 'digging-pick', 0.35), ('box-digger', 'leather-hard-hat', 0.30),
  ('box-pay', 'digging-pick', 0.25), ('box-pay', 'hauling-jerkin', 0.30), ('box-pay', 'pinch-bar', 0.15),
  ('box-furze', 'gaze-hide-gaiters', 0.35), ('box-furze', 'hook-pole', 0.20),
  ('box-robbers', 'steel-bonnet', 0.35), ('box-robbers', 'hook-pole', 0.25), ('box-robbers', 'gaze-hide-gaiters', 0.15),
  ('box-porter', 'shutter-board', 0.30), ('box-porter', 'watchmans-boots', 0.25), ('box-porter', 'cord-wound-jack', 0.20),
  ('box-chained-shop', 'shutter-board', 0.25), ('box-chained-shop', 'skinners-cap', 0.25), ('box-chained-shop', 'harness-leathers', 0.25),
  ('box-knocked-through', 'cord-wound-jack', 0.35), ('box-knocked-through', 'shutter-board', 0.20), ('box-knocked-through', 'skinners-cap', 0.20),
  ('box-vestry', 'cord-wound-jack', 0.35), ('box-vestry', 'bellmans-coat', 0.30);
-- ...and the gaoler's box hardly ever pays for its own key.
UPDATE cache_loot SET chance = 0.10 WHERE cache_id = 'box-lock-up' AND item_id = 'strongbox-key';
