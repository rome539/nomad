-- THE COLD STONE KEY OPENS SOMETHING AGAIN (rome, 2026-12-02). The stone-sleeper's
-- key was cut for the box of dressed stone beside it (410); 412 took that box down
-- under the Ring of Nine with no lock, and the key the sleeper still drops opened
-- nothing. Its own box stands at the head of the sleeper's hollow now: the key that
-- comes out of the sleeper opens it, no rock forces it (zone-data UNFORCED_KEYS),
-- and it is never found empty (DOOR_PRIZE_BOXES). It holds four pieces found nowhere
-- else, cut from the hollow the sleeper lay in (not the ring's stone set), and the
-- things a deep box holds besides: pearls, black glass, fat, tobacco, a lamp, and the
-- world's five roaming legendaries at the rate every box has them.
INSERT INTO caches (id, room_id, name, description, key_item, refill_secs) VALUES
  ('box-sleeper', 'the-worn-hollow', 'a box of dressed stone', 'A low box cut out of one block of the pale stone, standing at the head of the hollow where a head would lie, its lid fitted so close that no blade would go into the join. In the middle of the lid is a single square hole.', 'sleepers-key', 1800);
INSERT INTO item_templates (id, name, description, rarity, dmg, slot, armor, speed, sweep, weight, bleed, stun, barter, traits) VALUES
  ('hollows-flag', 'the hollow''s flag', 'A slab of the white stone broken off the rim of the sleeper''s hollow, polished as smooth as glass by its lying, with a grip worn into one end where the stone was thinnest. It is very heavy for its size, and what it comes down on stays down.', 'epic', 4, 'weapon', 0, 1, 1, 4, 0, 0.24, 19, 'weighted'),
  ('sleepers-dust-mantle', 'the sleeper''s-dust mantle', 'A long mantle of grey cloth that lay in the dust of the hollow for longer than cloth should last, and took the cold of it into the weave. It makes no sound, it keeps you warm in the way the stone keeps cold, and a cut under it closes sooner than it should.', 'epic', 0, 'cloak', 2, 1, 1, 1, 0, 0, 19, 'quiet,staunched,fleeced'),
  ('brow-of-the-hollow', 'the brow of the hollow', 'A cap cut from the white stone where the sleeper''s head lay, worn to the curve of a skull bigger than yours and lined with felt to make it fit. Blows ring off it and go nowhere, and nothing that cuts finds its way under.', 'epic', 0, 'helm', 3, 1, 1, 2, 0, 0, 19, 'padded,mailward'),
  ('slab-soled-boots', 'a pair of slab-soled boots', 'Boots of close grey hide on soles of the dressed stone itself, cut thin and set so that the foot comes down flat and silent. Water does not get into them, and nothing hears them come.', 'epic', 0, 'feet', 3, 1, 1, 2, 0, 0, 19, 'quiet,watertight');
INSERT INTO cache_loot (cache_id, item_id, chance) VALUES
  ('box-sleeper', 'hollows-flag', 0.25), ('box-sleeper', 'sleepers-dust-mantle', 0.25),
  ('box-sleeper', 'brow-of-the-hollow', 0.25), ('box-sleeper', 'slab-soled-boots', 0.25),
  ('box-sleeper', 'grave-pearl', 0.2), ('box-sleeper', 'glassed-stone', 0.2), ('box-sleeper', 'fat', 0.2),
  ('box-sleeper', 'dry-cigarettes', 0.2), ('box-sleeper', 'belt-lamp', 0.12), ('box-sleeper', 'drowned-pearl', 0.05),
  ('box-sleeper', 'mirror-plate', 0.0015), ('box-sleeper', 'pale-tread', 0.0015), ('box-sleeper', 'still-water-shroud', 0.0015),
  ('box-sleeper', 'the-cold-lining', 0.0015), ('box-sleeper', 'the-head-start', 0.0015);
UPDATE rooms SET description = 'A long chamber floored with great white flags, and down the middle of it, worn into the stone, a hollow the shape of a lying body four times the length of a man, polished smooth as glass by lying. The cold air comes up through the joints all round the hollow and not through any other. Everything in this room faces the hollow. At its head, where a head would lie, stands a low box cut out of one block of the pale stone, with a single square hole in its lid.' WHERE id = 'the-worn-hollow';
