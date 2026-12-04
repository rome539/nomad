-- 427: THE BIG TROPHIES WEIGH (2026-12-04).
--
-- 426 weighed the heavy pelts and hides and left every other trophy at 0 kg. A
-- look down the whole list put the rest right:
--   the otter's pelt and the old glutton's skull weigh a kilo, as they look;
--   the lion's pelt weighs the bear's 4, not twice it;
--   the white roe's hide weighs the roe hide's 1;
--   the Gaunt's paper-thin pelt and the gulper's light jaw come down to 1;
--   the hollow lantern weighs what every other lantern does, 1;
--   and the wolf's skull, the last trophy under a kilo with any weight, goes to
--   nothing with the feathers, fangs and teeth.
UPDATE item_templates SET weight = 4 WHERE id = 'lion-pelt';
UPDATE item_templates SET weight = 1 WHERE id IN ('otter-pelt', 'glutton-skull', 'white-hide', 'gaunt-pelt', 'gulper-jaw', 'warden-lantern');
UPDATE item_templates SET weight = 0 WHERE id = 'wolf-skull';
