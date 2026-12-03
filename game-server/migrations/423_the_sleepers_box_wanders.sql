-- THE SLEEPER'S BOX WANDERS THE BOTTOM FLOOR (rome, 2026-12-02). It stood at the
-- head of the sleeper's hollow, so the key and the box were won in the same room.
-- It is somewhere else on the bottom floor now, a new room each time it is opened
-- (cave-shift SLEEPER_BOX_ROOMS), never the hollow; the floor has to be walked to
-- find it. Its words no longer put it at the hollow's head, and the hollow's no
-- longer have it standing there. Its lock is unchanged: only the cold stone key
-- (UNFORCED_KEYS), never a rock or a ring.
UPDATE caches SET description = 'A low box cut out of one block of the pale stone, set down on the flags as if it had always stood here, its lid fitted so close that no blade would go into the join. In the middle of the lid is a single square hole.' WHERE id = 'box-sleeper';
UPDATE rooms SET description = 'A long chamber floored with great white flags, and down the middle of it, worn into the stone, a hollow the shape of a lying body four times the length of a man, polished smooth as glass by lying. The cold air comes up through the joints all round the hollow and not through any other. Everything in this room faces the hollow.' WHERE id = 'the-worn-hollow';
