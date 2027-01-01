-- 478: FEWER TROPHIES IN GODLEAVE (2027-01-01). It is full of the dead, and at the world's usual odds one walk through it
-- filled a pack with house-keys and door-knots. About a third of what it was. The
-- Alderman keeps his: there is one of him.
UPDATE mob_templates SET loot_chance = 0.10 WHERE id = 'lodger';
UPDATE mob_templates SET loot_chance = 0.16 WHERE id = 'the-landlord';
UPDATE mob_templates SET loot_chance = 0.12 WHERE id = 'door-tier';
UPDATE mob_templates SET loot_chance = 0.20 WHERE id = 'the-first-tier';
UPDATE mob_templates SET loot_chance = 0.20 WHERE id = 'the-bellman';
