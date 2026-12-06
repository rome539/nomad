-- THE DRAKE COMES BACK ON WHAT IT EATS (2026-12-06, ai.drakeDrag).
--
-- It stayed dead a fixed 20 hours. Now its return waits on the animals it
-- hunts across every country it flies: its clock here is the time for a full
-- world (5 hours), stretched up to four times as the world is hunted down. A
-- world as it usually stands, two thirds of it alive, brings it back in about
-- 10 hours, twice a day or so.
UPDATE mob_templates SET respawn_secs = 1800 WHERE id IN ('the-drake', 'the-pale-drake');
