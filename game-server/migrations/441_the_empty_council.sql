-- The middle of the High Floor. There is no chair there any more: the council still hangs on its
-- posts, and the Alderman stands among them. The room keeps its id, so nothing that points at it moves.
UPDATE rooms SET name = 'The Empty Council', description = 'The middle of the High Floor, and the middle of the town. Seven posts have been set up along one side of it. On six of them hangs a black gown with a tall hat over it, empty, and the moth has been in them. The seventh post is bare. From here there can be seen every way up and every way in, and nothing at all of the street. Four nets of knotted cord lie flat on the lead, one on each side.'
 WHERE id = 'the-aldermans-chair';
UPDATE mob_templates SET description = 'A heavy man gone hollow inside a black gown and a tall hat, standing with both hands folded on the head of the town''s mace. There is a key on a chain round his neck. He looks at you as he would at a hand put up out of turn.'
 WHERE id = 'the-alderman';
