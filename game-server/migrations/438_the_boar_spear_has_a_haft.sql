-- The boar spear was the one spear in the game without reach. It is as long as
-- the rest of them: it blunts a rush, finds what is off the ground, and keeps
-- a hand out of the thornback's thorns.
UPDATE item_templates SET traits = 'reach,' || traits
 WHERE id = 'boar-spear' AND (',' || traits || ',') NOT LIKE '%,reach,%';

-- Its words said it caught whatever stood beside the thing it killed. It never did.
UPDATE item_templates SET description = 'A hunting spear with a broad, winged head, cut for the moment the boar turns instead of running. The wings are there to stop what is on the point from coming any further up it.'
 WHERE id = 'boar-spear';
