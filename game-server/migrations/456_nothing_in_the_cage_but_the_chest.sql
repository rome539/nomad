-- NOTHING IN THE CAGE BUT THE CHEST (2026-12-28).
--
-- The room said there was a stool in the cage. There is no stool.
UPDATE rooms
   SET description = 'The town chest sits on the deck in an iron cage, the size of a bed, with one keyhole and the arms of Goodleave on its lid: a gate, shut. Somebody used to be locked in with the chest at night.'
 WHERE id = 'the-town-chest';
