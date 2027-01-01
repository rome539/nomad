-- 481: THE FREEDOM OF GODLEAVE (2027-01-01). What the town gives whoever won it back: one each, once, for
-- lighting its lamps and standing at the last of them (src/goodleave-won.ts). No box, creature, keeper or
-- forge has one. It stands beside the other legendary shields and has one thing of its own: once in an
-- hour, while it is up, a creature's killing blow does not kill (src/legendary.ts, sig-not-out).
INSERT INTO item_templates (id, name, description, rarity, edible, heal, lure, dmg, slot, armor, speed, sweep, weight, stun, block, bleed, barter, staunch, traits) VALUES
  ('the-freedom-of-godleave', 'the Freedom of Godleave', 'The copper plate from behind one of the town''s great lamps, as wide as a barrel head, with a strap riveted across the black side of it. The other side is so bright that there always seems to be a flame in it. Round the rim is cut: THE FREEDOM OF GODLEAVE, AND NONE GO OUT.', 'legendary', 0, 0, 0, 0, 'shield', 0, 1, 1, 5, 0.0, 0.3, 0, 30, 0, 'sig-not-out');
