-- BRONZE ON A BOARD (2026-12-27).
--
-- The bronze-faced shield breaks down into wood, and its words never said there was
-- any. They say what it is made of now.
UPDATE item_templates
   SET description = 'A round wooden board faced with thin bronze, beaten up into rings. It was buried under him polished, and it came up polished.'
 WHERE id = 'bronze-faced-shield';
