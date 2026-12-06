-- WORK ON THE BOARD (2026-12-06, jobs.ts).
--
-- The keeper posts jobs beside his bounties now. Two of them have you carry
-- something: a fetch job sends you for a find laid somewhere out in the country,
-- and a carry job hands you a sealed parcel to take from one gate to another.
-- Both are plain things: they go in the lockbox like anything else, and they
-- drop where you die like anything else. Worth nothing at the hatch.
INSERT INTO item_templates (id, name, description, rarity, barter, weight) VALUES
  ('job-find', 'an oilskin bundle',
   'Something wrapped tight in old oilskin and tied off with cord, heavier than it looks. Whatever is inside, it is not yours. The keeper wants it back.',
   'common', 0, 1),
  ('job-parcel', 'a sealed parcel',
   'A parcel done up in waxed cloth, the knots sealed over with the keeper''s mark. It is for someone at another gate, and the seal is not to be broken.',
   'common', 0, 1);
