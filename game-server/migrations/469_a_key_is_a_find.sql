-- A KEY IS A FIND (2026-12-30).
--
-- One thief in eight had a strongbox key on him, so ten of them were as good as a key,
-- and since then the boards, the farms and the shelves have come to give keys as well.
-- Off a body it is luck now: three in a hundred for people, one in a hundred for what
-- only swallowed or carried one off, and one in ten for the Waller, who is one man and
-- hours in coming back. No other key is touched.
UPDATE mob_keys SET drop_chance = 0.03 WHERE key_item = 'strongbox-key';
UPDATE mob_keys SET drop_chance = 0.01 WHERE key_item = 'strongbox-key' AND template_id IN ('carrion-vulture', 'glutton', 'dire-hyena');
UPDATE mob_keys SET drop_chance = 0.10 WHERE key_item = 'strongbox-key' AND template_id = 'the-waller';
