-- THE CUTTHROATS TAKE THEIR TIME (2026-12-30).
--
-- The four of them in the north kept the quick return that suits the fortress, and were
-- back in minutes where a footpad takes the better part of two hours, with a strongbox key
-- on one in eight of them. They come back at a footpad's pace now. The fortress's own are
-- hardly touched: there a cutthroat is what a cutpurse sometimes turns out to be.
UPDATE mob_templates SET respawn_secs = 600 WHERE id = 'cutthroat';
