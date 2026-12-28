-- SMOKES IN THE NORTH (2026-12-28).
--
-- Cigarettes come off things with hands (186): only where a person kept them.
-- The north's people were built without any, so its thieves and working men
-- carry them now as such people do everywhere else, and its four masters have
-- a tin. The animals, the dead in the mounds and the straw men have none.
INSERT INTO mob_keys (template_id, key_item, drop_chance) VALUES
  -- the road's thieves: a pack that has been sat on
  ('footpad',           'crushed-pack',       0.02),
  ('reiver',            'crushed-pack',       0.02),
  ('hookman',           'crushed-pack',       0.02),
  -- the ones who work with their hands roll their own
  ('netman',            'hand-rolled-smokes', 0.02),
  ('hauler',            'hand-rolled-smokes', 0.02),
  ('beater',            'hand-rolled-smokes', 0.02),
  ('bench-man',         'hand-rolled-smokes', 0.02),
  -- Goodleave is full of these, so it is seldom any one of them
  ('lodger',            'crushed-pack',       0.005),
  ('door-tier',         'hand-rolled-smokes', 0.005),
  -- and the masters had better
  ('the-bridge-holder', 'dry-cigarettes',     0.15),
  ('the-huntsman',      'dry-cigarettes',     0.15),
  ('the-quarry-master', 'dry-cigarettes',     0.15),
  ('the-alderman',      'dry-cigarettes',     0.15);
