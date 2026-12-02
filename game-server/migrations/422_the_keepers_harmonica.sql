-- THE KEEPER'S HARMONICA (2026-12-02).
--
-- A little tin mouth-organ the keeper keeps in his coat. Now and then, when a
-- wanderer stakes a trophy at the bones, he puts it up instead of fishing in
-- the bowl (HARMONICA_BET_ODDS in zone-data). Carried, `play` gives one of his
-- tunes, printed as the tab it is played from, and the page plays the same tab.
--
-- Not a trophy, not gear, not food: a rare thing with a small barter price, so
-- it can be traded or sold but is not worth much at the hatch.
INSERT INTO item_templates (id, name, description, rarity, barter) VALUES
  ('harmonica', 'a tin harmonica',
   'A little mouth-organ in a dented tin case, ten holes along its edge, the brass reeds inside gone dark with breath. Someone scratched a row of marks into the back of it, the way a man keeps count of something. It still plays.',
   'rare', 8);

