-- What four of the north's creatures and three of their things are said to look like, put right
-- against how they are drawn: a pole a man's own height, a harness with no rope on it, a green toad.
UPDATE mob_templates SET description = 'A lean man in a sailcloth coat, holding a pole as long as he is, with an iron hook on the end of it. He keeps the hook low and the pole between you. He looks past you, up the road and down it, to see who else is about.'
 WHERE id = 'hookman';
UPDATE mob_templates SET description = 'A big grey man in a leather harness, leaning, with an iron ring on his chest where the straps meet. All of him is dust but the palms of his hands.'
 WHERE id = 'hauler';
UPDATE mob_templates SET description = 'He takes the front, and has a knife on a string round his neck for cutting himself loose. The harness has worn right through his shirt, and the shirt has grown into him.'
 WHERE id = 'head-hauler';
UPDATE mob_templates SET description = 'A toad the size of a cow, green as the reeds, with dry mud flaking off its back and a mouth that goes all the way round. The eyes stand up on top of it like two wet stones.'
 WHERE id = 'slough';
UPDATE item_templates SET description = 'Six feet of ash with an iron hook at the end, the point turned back toward the hand. It was made for holding things that would sooner go.'
 WHERE id = 'hook-pole';
UPDATE item_templates SET description = 'One man''s loop of leather off a hauling harness, with a folded shirt stitched in where the chest goes.'
 WHERE id = 'haulers-loop';
UPDATE item_templates SET description = 'Stiff brown leather, made double over the chest and shoulders where the harness goes, and stuffed with hair between.'
 WHERE id = 'hauling-jerkin';
-- The two scarecrows, as they are drawn.
UPDATE rooms SET description = 'Bare earth, sown and rolled. In the middle of it stands a pole with a crosspiece, and a sack of straw buttoned into a coat. The arms are straight out and the head is down. The rooks sit on the hedge and look at it, and not one of them goes down into the field.'
 WHERE id = 'the-straw-mans-field';
UPDATE rooms SET description = 'A smaller field, with another scarecrow in it, straw in a buttoned coat. It has a sack for a head and somebody has troubled about the face. The pole stands a few yards from the hole it was first put in, and nearer to the house.'
 WHERE id = 'the-other-straw-man';
