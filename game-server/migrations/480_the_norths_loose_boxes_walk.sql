-- 480: THE NORTH'S LOOSE BOXES WALK (2027-01-01). Six of its twelve were only standing in their rooms.
-- Each now turns up somewhere new on its own ground every time it is opened (src/box-ground.ts), so the
-- words lose the one spot it was set in. The six that are built into their rooms stay in them.
UPDATE caches SET description = 'An iron-cornered box lying on its side, its strap chewed through and its lid scored by teeth. Whatever had hold of it never got it open.' WHERE id = 'box-heath';
UPDATE caches SET description = 'A chest that some flood carried off and left behind when it went down, with weed in the hasp and the lock holding.' WHERE id = 'box-levels';
UPDATE caches SET description = 'A long chest with a running deer burned into the lid. The lock is brass, and it has been polished this week.' WHERE id = 'box-hunt';
UPDATE caches SET description = 'A tin box with earth packed in its seams, its lock done up, and the key gone wherever the digger went.' WHERE id = 'box-digger';
UPDATE caches SET description = 'A chest with four locks, three of them left open. Somebody has written PAID on it, and somebody has rubbed that out.' WHERE id = 'box-pay';
UPDATE caches SET description = 'An iron box with somebody else''s name on it in brass. They have tried a hammer on it, and a bigger hammer. It is a good lock.' WHERE id = 'box-robbers';
