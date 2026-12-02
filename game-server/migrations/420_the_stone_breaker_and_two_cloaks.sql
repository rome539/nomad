-- 420: THE STONE-BREAKER, AND TWO CLOAKS THAT PAID YOU TO MAKE THEM (2026-12-01
-- audit). The gear pass of 2026-11-10 left no rare matched or beaten by another
-- of its rarity; the stone-breaker came in with the cave after it, and the
-- woodward's axe beat it on everything: the same damage, more stun, a bleed,
-- lighter, and one hand where it wants two. It is now the hardest-stunning of
-- the rares, which is what a sledge is for and what the second hand buys.
-- And breaking a piece down gives back less than making one costs (382): the
-- lion-pelt cloak and the old grey's mantle took three leather and broke into
-- four. They cost five now, as the other forged epics do.

UPDATE item_templates SET stun = 0.3 WHERE id = 'stone-breaker';
UPDATE forge_recipes SET scrap = 5 WHERE item_id IN ('lion-pelt-cloak', 'old-greys-mantle');
